import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { Telemetry as TelemetryEntity } from '../entities/telemetry.entity';
import { Device as DeviceEntity } from '../entities/device.entity';
import { Vehicle as VehicleEntity } from '../entities/vehicle.entity';
import { TenantContext } from '../common/tenant/tenant.context';
import { RoutePoint } from './types/telemetry.types';

/**
 * Douglas-Peucker algorithm for point simplification
 * Reduces the number of points in a polyline while preserving shape
 */
function douglasPeucker(points: RoutePoint[], epsilon: number): RoutePoint[] {
  if (points.length <= 2) return points;

  // Find the point with maximum distance from line between start and end
  let maxDist = 0;
  let index = 0;

  const start = points[0];
  const end = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const dist = perpendicularDistance(points[i], start, end);
    if (dist > maxDist) {
      maxDist = dist;
      index = i;
    }
  }

  // If max distance is greater than epsilon, recursively simplify
  if (maxDist > epsilon) {
    const left = douglasPeucker(points.slice(0, index + 1), epsilon);
    const right = douglasPeucker(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }

  return [start, end];
}

/**
 * Calculate perpendicular distance from point p to line ab
 */
function perpendicularDistance(p: RoutePoint, a: RoutePoint, b: RoutePoint): number {
  const lat1 = a.position.coordinates?.[1] ?? 0;
  const lon1 = a.position.coordinates?.[0] ?? 0;
  const lat2 = b.position.coordinates?.[1] ?? 0;
  const lon2 = b.position.coordinates?.[0] ?? 0;
  const latP = p.position.coordinates?.[1] ?? 0;
  const lonP = p.position.coordinates?.[0] ?? 0;

  const dx = lon2 - lon1;
  const dy = lat2 - lat1;

  if (dx === 0 && dy === 0) {
    // Points a and b are the same
    return Math.sqrt(Math.pow(lonP - lon1, 2) + Math.pow(latP - lat1, 2));
  }

  const t = ((lonP - lon1) * dx + (latP - lat1) * dy) / (dx * dx + dy * dy);
  const clampedT = Math.max(0, Math.min(1, t));

  const nearestLon = lon1 + clampedT * dx;
  const nearestLat = lat1 + clampedT * dy;

  return Math.sqrt(Math.pow(lonP - nearestLon, 2) + Math.pow(latP - nearestLat, 2));
}

@Injectable()
export class TelemetryService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelemetryService.name);
  private redis!: Redis;

  constructor(
    @InjectRepository(TelemetryEntity)
    private readonly telemetryRepo: Repository<TelemetryEntity>,
    @InjectRepository(DeviceEntity)
    private readonly deviceRepo: Repository<DeviceEntity>,
    @InjectRepository(VehicleEntity)
    private readonly vehicleRepo: Repository<VehicleEntity>,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = this.configService.get<number>('REDIS_PORT', 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD');

    this.redis = new Redis({
      host,
      port,
      password,
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    });

    this.redis.on('error', (err) => {
      this.logger.error('Redis connection error:', err);
    });

    this.logger.log('TelemetryService initialized with Redis');
  }

  async onModuleDestroy() {
    if (this.redis) {
      await this.redis.quit();
    }
  }

  /**
   * Get telemetry history for a device within a date range
   * - Ordered by recorded_at ASC
   * - Validates max range of 7 days
   * - Multi-tenant: device must belong to user's tenant
   */
  async getTelemetryHistory(
    deviceId: number,
    from: Date,
    to: Date,
  ): Promise<TelemetryEntity[]> {
    // Validate date range (max 7 days)
    const rangeMs = to.getTime() - from.getTime();
    const maxRangeMs = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds

    if (rangeMs > maxRangeMs) {
      throw new BadRequestException('Date range must be at most 7 days');
    }

    if (from > to) {
      throw new BadRequestException('From date must be before to date');
    }

    // Find device and verify tenant access
    const device = await this.deviceRepo.findOne({
      where: { id: deviceId },
    });

    if (!device) {
      throw new NotFoundException(`Device with ID ${deviceId} not found`);
    }

    this.ensureTenantAllowed(device);

    // Query telemetry ordered by recorded_at ASC
    const telemetry = await this.telemetryRepo.find({
      where: {
        deviceId,
        recordedAt: Between(from, to),
      },
      order: {
        recordedAt: 'ASC',
      },
    });

    return telemetry;
  }

  /**
   * Get route replay points for a vehicle within a date range
   * - Uses currentDeviceId from vehicle
   * - Simplifies points using Douglas-Peucker if > 1000 points
   * - Returns RoutePoint with position, speed, direction, recordedAt
   */
  async getRouteReplay(
    vehicleId: number,
    from: Date,
    to: Date,
  ): Promise<RoutePoint[]> {
    // Validate date range (max 7 days)
    const rangeMs = to.getTime() - from.getTime();
    const maxRangeMs = 7 * 24 * 60 * 60 * 1000;

    if (rangeMs > maxRangeMs) {
      throw new BadRequestException('Date range must be at most 7 days');
    }

    if (from > to) {
      throw new BadRequestException('From date must be before to date');
    }

    // Find vehicle
    const vehicle = await this.vehicleRepo.findOne({
      where: { id: vehicleId },
      relations: ['currentDevice'],
    });

    if (!vehicle) {
      throw new NotFoundException(`Vehicle with ID ${vehicleId} not found`);
    }

    // Check operation access (vehicle belongs to operation in user's tenant)
    await this.ensureVehicleOperationAllowed(vehicle);

    if (!vehicle.currentDeviceId) {
      return []; // No device assigned to vehicle
    }

    // Query telemetry for the device's assigned to vehicle
    const telemetry = await this.telemetryRepo.find({
      where: {
        deviceId: vehicle.currentDeviceId,
        recordedAt: Between(from, to),
      },
      order: {
        recordedAt: 'ASC',
      },
      select: [
        'position',
        'latitude',
        'longitude',
        'speed',
        'direction',
        'recordedAt',
      ],
    });

    // Map to RoutePoint
    let routePoints: RoutePoint[] = telemetry.map((t) => ({
      position: {
        type: 'Point',
        coordinates: t.longitude && t.latitude
          ? [t.longitude, t.latitude]
          : (t.position as any)?.coordinates || [0, 0],
      },
      speed: t.speed,
      direction: t.direction,
      recordedAt: t.recordedAt,
    }));

    // Simplify if > 1000 points using Douglas-Peucker
    if (routePoints.length > 1000) {
      const epsilon = 0.0001; // Adjust based on desired precision
      routePoints = douglasPeucker(routePoints, epsilon);
      this.logger.debug(
        `Route simplified from ${telemetry.length} to ${routePoints.length} points`,
      );
    }

    return routePoints;
  }

  /**
   * Get last telemetry for a device
   * - Tries Redis first (key: device:{imei}:last)
   * - Falls back to PostgreSQL if not found
   */
  async getLastTelemetry(deviceId: number): Promise<TelemetryEntity | null> {
    // Find device
    const device = await this.deviceRepo.findOne({
      where: { id: deviceId },
    });

    if (!device) {
      throw new NotFoundException(`Device with ID ${deviceId} not found`);
    }

    this.ensureTenantAllowed(device);

    // Try Redis first using IMEI
    if (device.imei) {
      try {
        const cached = await this.redis.get(`device:${device.imei}:last`);
        if (cached) {
          this.logger.debug(`Cache hit for last telemetry: device ${deviceId}`);
          const parsed = JSON.parse(cached);
          // Convert to TelemetryEntity-like object
          return {
            ...parsed,
            id: parsed.id || '0',
            deviceId,
            recordedAt: new Date(parsed.recorded_at || parsed.recordedAt),
            receivedAt: parsed.received_at || parsed.receivedAt
              ? new Date(parsed.received_at || parsed.receivedAt)
              : null,
            position: parsed.position || null,
            latitude: parsed.latitude ?? parsed.lat ?? null,
            longitude: parsed.longitude ?? parsed.lon ?? null,
            speed: parsed.speed ?? null,
            direction: parsed.direction ?? null,
            satellites: parsed.satellites ?? null,
            gpsValid: parsed.gps_valid ?? parsed.gpsValid ?? null,
          } as TelemetryEntity;
        }
      } catch (error) {
        this.logger.warn('Redis cache read error, falling back to database:', error);
      }
    }

    // Fallback to PostgreSQL
    const telemetry = await this.telemetryRepo.findOne({
      where: { deviceId },
      order: { recordedAt: 'DESC' },
    });

    return telemetry || null;
  }

  /**
   * Get device by ID (with tenant check)
   */
  async getDevice(deviceId: number): Promise<DeviceEntity> {
    const device = await this.deviceRepo.findOne({
      where: { id: deviceId },
    });

    if (!device) {
      throw new NotFoundException(`Device with ID ${deviceId} not found`);
    }

    this.ensureTenantAllowed(device);
    return device;
  }

  /**
   * Ensure device belongs to current tenant
   */
  private ensureTenantAllowed(device: DeviceEntity): void {
    if (TenantContext.isSuperAdmin()) return;

    const tenantId = TenantContext.getTenantId();
    if (tenantId == null || device.tenantId !== tenantId) {
      throw new ForbiddenException('Not allowed to access this device');
    }
  }

  /**
   * Ensure vehicle's operation belongs to current tenant
   */
  private async ensureVehicleOperationAllowed(vehicle: VehicleEntity): Promise<void> {
    if (TenantContext.isSuperAdmin()) return;

    const tenantId = TenantContext.getTenantId();
    if (tenantId == null) {
      throw new ForbiddenException('Not allowed to access this vehicle');
    }

    // Load operation to check tenant
    const operation = await this.vehicleRepo.manager.findOne('Operation', {
      where: { id: vehicle.operationId },
    }) as { id: number; tenantId: number } | null;

    if (!operation || operation.tenantId !== tenantId) {
      throw new ForbiddenException('Not allowed to access this vehicle');
    }
  }
}
