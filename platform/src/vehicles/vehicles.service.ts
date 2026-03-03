import { Injectable, NotFoundException, ForbiddenException, BadRequestException, ConflictException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { Vehicle, VehicleStatus, VehicleType } from '../entities/vehicle.entity';
import { Device, DeviceRegistrationStatus } from '../entities/device.entity';
import { Telemetry } from '../entities/telemetry.entity';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { ListVehicleDto } from './dto/list-vehicle.dto';
import { Operation } from '../entities/operation.entity';
import { TenantContext } from '../common/tenant/tenant.context';

@Injectable()
export class VehiclesService {
  private readonly logger = new Logger(VehiclesService.name);

  constructor(
    @InjectRepository(Vehicle) private readonly vehicleRepo: Repository<Vehicle>,
    @InjectRepository(Operation) private readonly opRepo: Repository<Operation>,
    @InjectRepository(Device) private readonly deviceRepo: Repository<Device>,
    @InjectRepository(Telemetry) private readonly telemetryRepo: Repository<Telemetry>,
  ) {}

  async create(dto: CreateVehicleDto): Promise<Vehicle> {
    const op = await this.opRepo.findOne({ where: { id: dto.operationId } });
    if (!op) throw new NotFoundException('Operation not found');

    if (!TenantContext.isSuperAdmin()) {
      const userTenantId = TenantContext.getTenantId();
      if (userTenantId == null || op.tenantId !== userTenantId) throw new ForbiddenException('Not allowed');
    }

    // Validar placa única por tenant
    const tenantId = TenantContext.isSuperAdmin() ? op.tenantId : TenantContext.getTenantId();
    const existingVehicle = await this.vehicleRepo.findOne({
      where: { plate: dto.plate },
      relations: ['operation'],
    });
    if (existingVehicle && existingVehicle.operation?.tenantId === tenantId) {
      throw new ConflictException('Placa já existe neste tenant');
    }

    let device = null;
    if (dto.currentDeviceId) {
      device = await this.deviceRepo.findOne({ where: { id: dto.currentDeviceId } });
      if (!device) throw new NotFoundException('Device not found');
      // Ensure device tenant matches (if tenanted)
      if (!TenantContext.isSuperAdmin()) {
        const userTenantId = TenantContext.getTenantId();
        if (device.tenantId !== null && device.tenantId !== userTenantId) {
          throw new ForbiddenException('Device belongs to another tenant');
        }
      }
    }

    const v = this.vehicleRepo.create();
    v.operationId = dto.operationId;
    v.plate = dto.plate;
    v.model = dto.model ?? null;
    v.year = dto.year ?? null;
    v.type = dto.type ?? VehicleType.OTHER;
    v.color = dto.color ?? null;
    v.chassis = dto.chassis ?? null;
    v.currentDeviceId = dto.currentDeviceId ?? null;
    v.status = dto.status ?? VehicleStatus.ACTIVE;

    try {
      return await this.vehicleRepo.save(v);
    } catch (err) {
      throw new BadRequestException('Failed to create vehicle');
    }
  }

  async findAll(query: ListVehicleDto): Promise<Vehicle[]> {
    const qb = this.vehicleRepo.createQueryBuilder('v');

    if (query?.operationId) {
      qb.andWhere('v.operation_id = :opid', { opid: query.operationId });
    }

    if (query?.plate) {
      qb.andWhere('v.plate ILIKE :plate', { plate: `%${query.plate}%` });
    }

    // join operation to enforce tenant
    qb.leftJoinAndSelect('v.operation', 'op');
    qb.leftJoinAndSelect('v.currentDevice', 'device');

    if (!TenantContext.isSuperAdmin()) {
      const userTenantId = TenantContext.getTenantId();
      if (userTenantId != null) qb.andWhere('op.tenant_id = :tid', { tid: userTenantId });
    }

    const page = query?.page ?? 1;
    const limit = query?.limit ?? 25;
    qb.skip((page - 1) * limit).take(limit);

    return qb.getMany();
  }

  async findOne(id: number): Promise<Vehicle> {
    const v = await this.vehicleRepo.findOne({ where: { id }, relations: ['operation', 'currentDevice'] });
    if (!v) throw new NotFoundException('Vehicle not found');

    if (!TenantContext.isSuperAdmin()) {
      const userTenantId = TenantContext.getTenantId();
      if (userTenantId == null || v.operation?.tenantId !== userTenantId) throw new ForbiddenException('Not allowed');
    }

    return v;
  }

  async update(id: number, dto: UpdateVehicleDto): Promise<Vehicle> {
    const v = await this.vehicleRepo.findOne({ where: { id } });
    if (!v) throw new NotFoundException('Vehicle not found');

    const op = await this.opRepo.findOne({ where: { id: v.operationId } });
    if (!op) throw new NotFoundException('Operation not found');

    if (!TenantContext.isSuperAdmin()) {
      const userTenantId = TenantContext.getTenantId();
      if (userTenantId == null || op.tenantId !== userTenantId) throw new ForbiddenException('Not allowed');
    }

    if (dto.currentDeviceId) {
      const device = await this.deviceRepo.findOne({ where: { id: dto.currentDeviceId } });
      if (!device) throw new NotFoundException('Device not found');
      if (!TenantContext.isSuperAdmin()) {
        const userTenantId = TenantContext.getTenantId();
        if (device.tenantId !== null && device.tenantId !== userTenantId) {
          throw new ForbiddenException('Device belongs to another tenant');
        }
      }
    }

    Object.assign(v, dto);
    return this.vehicleRepo.save(v);
  }

  async remove(id: number): Promise<void> {
    const v = await this.vehicleRepo.findOne({ where: { id }, relations: ['operation'] });
    if (!v) throw new NotFoundException('Vehicle not found');

    if (!TenantContext.isSuperAdmin()) {
      const userTenantId = TenantContext.getTenantId();
      if (userTenantId == null || v.operation?.tenantId !== userTenantId) throw new ForbiddenException('Not allowed');
    }

    await this.vehicleRepo.remove(v);
  }

  async assignDeviceToVehicle(vehicleId: number, deviceId: number): Promise<Vehicle> {
    const vehicle = await this.vehicleRepo.findOne({ where: { id: vehicleId }, relations: ['operation'] });
    if (!vehicle) throw new NotFoundException('Vehicle not found');

    const device = await this.deviceRepo.findOne({ where: { id: deviceId } });
    if (!device) throw new NotFoundException('Device not found');

    // Verificar se device está ativo
    if (!device.isActive) {
      throw new BadRequestException('Device is not active');
    }

    // Verificar se device está pending/active
    if (![DeviceRegistrationStatus.PENDING, DeviceRegistrationStatus.ACTIVE].includes(device.registrationStatus)) {
      throw new BadRequestException('Device must be in PENDING or ACTIVE status');
    }

    // Validar tenant
    const contextTenantId = TenantContext.isSuperAdmin() ? null : TenantContext.getTenantId();
    if (contextTenantId != null) {
      if (vehicle.operation?.tenantId !== contextTenantId) {
        throw new ForbiddenException('Vehicle belongs to another tenant');
      }
      if (device.tenantId !== null && device.tenantId !== contextTenantId) {
        throw new ForbiddenException('Device belongs to another tenant');
      }
    }

    // Desvincular device anterior se houver
    if (vehicle.currentDeviceId && vehicle.currentDeviceId !== deviceId) {
      const previousDevice = await this.deviceRepo.findOne({ where: { id: vehicle.currentDeviceId } });
      if (previousDevice) {
        // Opcional: limpar relação do device anterior
        this.logger?.debug?.(`Unassigning previous device ${previousDevice.id} from vehicle ${vehicleId}`);
      }
    }

    // Atualizar device.tenant_id se pending
    if (device.registrationStatus === DeviceRegistrationStatus.PENDING) {
      device.tenantId = vehicle.operation?.tenantId ?? null;
      device.registrationStatus = DeviceRegistrationStatus.ACTIVE;
      await this.deviceRepo.save(device);
    }

    // Atualizar vehicle
    vehicle.currentDeviceId = deviceId;
    return this.vehicleRepo.save(vehicle);
  }

  /**
   * Get complete vehicle details including telemetry and position history
   * - Vehicle information
   * - Current telemetry (real-time)
   * - Position history (last 24h)
   */
  async getVehicleDetails(id: number): Promise<{
    vehicle: Vehicle;
    operation: Operation | null;
    currentTelemetry: Telemetry | null;
    positionHistory: Array<{
      latitude: number;
      longitude: number;
      speed: number | null;
      direction: number | null;
      recordedAt: Date;
    }>;
  }> {
    // Get vehicle with relations
    const vehicle = await this.vehicleRepo.findOne({
      where: { id },
      relations: ['operation', 'currentDevice'],
    });
    if (!vehicle) throw new NotFoundException('Vehicle not found');

    // Tenant check
    if (!TenantContext.isSuperAdmin()) {
      const userTenantId = TenantContext.getTenantId();
      if (userTenantId == null || vehicle.operation?.tenantId !== userTenantId) {
        throw new ForbiddenException('Not allowed');
      }
    }

    // Get current telemetry
    let currentTelemetry: Telemetry | null = null;
    if (vehicle.currentDeviceId) {
      currentTelemetry = await this.telemetryRepo.findOne({
        where: { deviceId: vehicle.currentDeviceId },
        order: { recordedAt: 'DESC' },
      });
    }

    // Get position history (last 24 hours)
    let positionHistory: Array<{
      latitude: number;
      longitude: number;
      speed: number | null;
      direction: number | null;
      recordedAt: Date;
    }> = [];

    if (vehicle.currentDeviceId) {
      const to = new Date();
      const from = new Date(to.getTime() - 24 * 60 * 60 * 1000); // 24h ago

      const history = await this.telemetryRepo.find({
        where: {
          deviceId: vehicle.currentDeviceId,
          recordedAt: Between(from, to),
          latitude: Not(IsNull()),
          longitude: Not(IsNull()),
        },
        order: { recordedAt: 'DESC' },
        take: 1000, // Limit to last 1000 points
        select: ['latitude', 'longitude', 'speed', 'direction', 'recordedAt'],
      });

      positionHistory = history
        .filter((t) => t.latitude !== null && t.longitude !== null)
        .map((t) => ({
          latitude: t.latitude!,
          longitude: t.longitude!,
          speed: t.speed,
          direction: t.direction,
          recordedAt: t.recordedAt,
        }));
    }

    return {
      vehicle,
      operation: vehicle.operation || null,
      currentTelemetry,
      positionHistory,
    };
  }
}

import { IsNull, Not } from 'typeorm';
