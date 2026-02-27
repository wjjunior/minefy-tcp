import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Device, DeviceRegistrationStatus } from '../entities/device.entity';
import { Vehicle } from '../entities/vehicle.entity';
import { Telemetry } from '../entities/telemetry.entity';
import { CreateDeviceInput, UpdateDeviceInput, DeviceFilter } from './types/device.inputs';
import { JwtPayload } from '../auth/jwt.strategy';
import { TenantContext } from '../common/tenant/tenant.context';

@Injectable()
export class DevicesService {
  constructor(
    @InjectRepository(Device) private readonly deviceRepo: Repository<Device>,
    @InjectRepository(Vehicle) private readonly vehicleRepo: Repository<Vehicle>,
    @InjectRepository(Telemetry) private readonly telemetryRepo: Repository<Telemetry>,
  ) {}

  async findAll(filter?: DeviceFilter, caller?: JwtPayload): Promise<Device[]> {
    const qb = this.deviceRepo.createQueryBuilder('device');

    // Apply filters
    if (filter?.registrationStatus) {
      qb.andWhere('device.registrationStatus = :status', { status: filter.registrationStatus });
    }
    if (filter?.isActive !== undefined) {
      qb.andWhere('device.isActive = :isActive', { isActive: filter.isActive });
    }
    if (filter?.search) {
      qb.andWhere('(device.imei ILIKE :search OR CAST(device.deviceId AS TEXT) ILIKE :search)', {
        search: `%${filter.search}%`,
      });
    }

    // Multi-tenant: non-super-admins only see their tenant's devices
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId != null) {
        qb.andWhere('device.tenantId = :tenantId', { tenantId });
      }
    }

    return qb.getMany();
  }

  async findOne(id: number): Promise<Device> {
    const device = await this.deviceRepo.findOne({ where: { id } });
    if (!device) {
      throw new NotFoundException('Device not found');
    }
    // Ensure tenant allowed
    this.ensureTenantAllowed(device);
    return device;
  }

  async findByVehicle(vehicleId: number, caller?: JwtPayload): Promise<Device | null> {
    // Find vehicle first
    const vehicle = await this.vehicleRepo.findOne({
      where: { id: vehicleId },
      relations: ['currentDevice'],
    });
    if (!vehicle || !vehicle.currentDevice) {
      return null;
    }
    // Ensure tenant allowed
    this.ensureTenantAllowed(vehicle.currentDevice);
    return vehicle.currentDevice;
  }

  async create(input: CreateDeviceInput, caller: JwtPayload): Promise<Device> {
    // Check duplicate IMEI
    const existing = await this.deviceRepo.findOne({ where: { imei: input.imei } });
    if (existing) {
      throw new ConflictException('Device with this IMEI already exists');
    }

    const device = this.deviceRepo.create({
      imei: input.imei,
      hwVersion: input.hwVersion,
      fwVersion: input.fwVersion,
      deviceId: input.deviceId,
      registrationStatus: input.registrationStatus || DeviceRegistrationStatus.PENDING,
      firstSeen: input.firstSeen || new Date(),
      lastSeen: input.lastSeen || new Date(),
      isActive: input.isActive !== undefined ? input.isActive : true,
      tenantId: caller.tenantId,
    });

    return this.deviceRepo.save(device);
  }

  async update(id: number, input: UpdateDeviceInput, caller: JwtPayload): Promise<Device> {
    const device = await this.deviceRepo.findOne({ where: { id } });
    if (!device) {
      throw new NotFoundException('Device not found');
    }
    this.ensureTenantAllowed(device);

    // Update fields
    if (input.imei !== undefined) device.imei = input.imei;
    if (input.hwVersion !== undefined) device.hwVersion = input.hwVersion;
    if (input.fwVersion !== undefined) device.fwVersion = input.fwVersion;
    if (input.deviceId !== undefined) device.deviceId = input.deviceId;
    if (input.registrationStatus !== undefined) device.registrationStatus = input.registrationStatus;
    if (input.lastSeen !== undefined) device.lastSeen = input.lastSeen;
    if (input.isActive !== undefined) device.isActive = input.isActive;

    return this.deviceRepo.save(device);
  }

  async delete(id: number, caller: JwtPayload): Promise<boolean> {
    const device = await this.deviceRepo.findOne({ where: { id } });
    if (!device) {
      throw new NotFoundException('Device not found');
    }
    this.ensureTenantAllowed(device);

    await this.deviceRepo.remove(device);
    return true;
  }

  async getLatestTelemetry(deviceId: number): Promise<Telemetry | null> {
    const telemetry = await this.telemetryRepo.findOne({
      where: { deviceId },
      order: { recordedAt: 'DESC' },
    });
    return telemetry || null;
  }

  private ensureTenantAllowed(device: Device): void {
    if (TenantContext.isSuperAdmin()) return;
    const tenantId = TenantContext.getTenantId();
    if (tenantId == null || device.tenantId !== tenantId) {
      throw new ForbiddenException('Not allowed to access this device');
    }
  }
}