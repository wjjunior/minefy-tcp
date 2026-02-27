import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between, MoreThanOrEqual, LessThanOrEqual, IsNull, Not } from 'typeorm';
import { Telemetry } from '../entities/telemetry.entity';
import { Device } from '../entities/device.entity';
import { TelemetryFilter, PaginationInput } from './types/telemetry.inputs';
import { TelemetryPaginated } from './types/telemetry.types';
import { JwtPayload } from '../auth/jwt.strategy';
import { TenantContext } from '../common/tenant/tenant.context';

@Injectable()
export class TelemetryService {
  constructor(
    @InjectRepository(Telemetry) private readonly telemetryRepo: Repository<Telemetry>,
    @InjectRepository(Device) private readonly deviceRepo: Repository<Device>,
  ) {}

  /**
   * Get telemetry for a specific device with optional filtering
   */
  async getTelemetry(
    deviceId: number,
    filter?: TelemetryFilter,
    pagination?: PaginationInput,
  ): Promise<TelemetryPaginated> {
    // First, verify the device exists and user has access
    const device = await this.deviceRepo.findOne({ where: { id: deviceId } });
    if (!device) {
      throw new NotFoundException('Device not found');
    }

    // Ensure tenant allowed
    this.ensureTenantAllowed(device);

    const qb = this.telemetryRepo.createQueryBuilder('telemetry');
    qb.where('telemetry.device_id = :deviceId', { deviceId });

    // Apply filters
    if (filter?.startDate) {
      qb.andWhere('telemetry.recorded_at >= :startDate', { startDate: filter.startDate });
    }

    if (filter?.endDate) {
      qb.andWhere('telemetry.recorded_at <= :endDate', { endDate: filter.endDate });
    }

    if (filter?.hasPosition === true) {
      qb.andWhere('telemetry.latitude IS NOT NULL AND telemetry.longitude IS NOT NULL');
    } else if (filter?.hasPosition === false) {
      qb.andWhere('telemetry.latitude IS NULL OR telemetry.longitude IS NULL');
    }

    // Get total count
    const total = await qb.getCount();

    // Apply pagination
    const page = pagination?.page || 1;
    const limit = Math.min(pagination?.limit || 50, 100); // Max 100 per page
    const offset = (page - 1) * limit;

    // Apply sorting
    const sortBy = pagination?.sortBy || 'recorded_at';
    const sortOrder = pagination?.sortOrder || 'DESC';
    qb.orderBy(`telemetry.${sortBy}`, sortOrder);

    qb.skip(offset).take(limit);

    const items = await qb.getMany();

    return {
      items,
      total,
      page,
      limit,
      hasNext: offset + limit < total,
      hasPrev: page > 1,
    };
  }

  /**
   * Get telemetry history with filtering across devices
   */
  async getTelemetryHistory(
    filter: TelemetryFilter,
    pagination?: PaginationInput,
    caller?: JwtPayload,
  ): Promise<TelemetryPaginated> {
    const qb = this.telemetryRepo.createQueryBuilder('telemetry');

    // Apply filters
    if (filter.deviceId) {
      qb.andWhere('telemetry.device_id = :deviceId', { deviceId: filter.deviceId });
    }

    if (filter.startDate) {
      qb.andWhere('telemetry.recorded_at >= :startDate', { startDate: filter.startDate });
    }

    if (filter.endDate) {
      qb.andWhere('telemetry.recorded_at <= :endDate', { endDate: filter.endDate });
    }

    if (filter.hasPosition === true) {
      qb.andWhere('telemetry.latitude IS NOT NULL AND telemetry.longitude IS NOT NULL');
    } else if (filter.hasPosition === false) {
      qb.andWhere('telemetry.latitude IS NULL OR telemetry.longitude IS NULL');
    }

    // Multi-tenant: non-super-admins only see their tenant's devices
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId != null) {
        qb.innerJoin('devices', 'device', 'device.id = telemetry.device_id');
        qb.andWhere('device.tenant_id = :tenantId', { tenantId });
      } else {
        // Regular users without tenant context shouldn't see any telemetry
        return {
          items: [],
          total: 0,
          page: 1,
          limit: pagination?.limit || 50,
          hasNext: false,
          hasPrev: false,
        };
      }
    }

    // Get total count
    const total = await qb.getCount();

    // Apply pagination
    const page = pagination?.page || 1;
    const limit = Math.min(pagination?.limit || 50, 100); // Max 100 per page
    const offset = (page - 1) * limit;

    // Apply sorting
    const sortBy = pagination?.sortBy || 'recorded_at';
    const sortOrder = pagination?.sortOrder || 'DESC';
    qb.orderBy(`telemetry.${sortBy}`, sortOrder);

    qb.skip(offset).take(limit);

    const items = await qb.getMany();

    return {
      items,
      total,
      page,
      limit,
      hasNext: offset + limit < total,
      hasPrev: page > 1,
    };
  }

  /**
   * Get latest telemetry for a device
   */
  async getLatestTelemetry(deviceId: number): Promise<Telemetry | null> {
    const device = await this.deviceRepo.findOne({ where: { id: deviceId } });
    if (!device) {
      throw new NotFoundException('Device not found');
    }

    // Ensure tenant allowed
    this.ensureTenantAllowed(device);

    return this.telemetryRepo.findOne({
      where: { deviceId },
      order: { recordedAt: 'DESC' } as any,
    });
  }

  /**
   * Ensure the current user has access to the device
   */
  private ensureTenantAllowed(device: Device): void {
    if (TenantContext.isSuperAdmin()) return;
    
    const tenantId = TenantContext.getTenantId();
    if (tenantId == null || device.tenantId !== tenantId) {
      throw new ForbiddenException('Not allowed to access this device');
    }
  }
}