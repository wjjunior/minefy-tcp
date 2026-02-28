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

  /**
   * Create a new device
   */
  async create(input: CreateDeviceInput, caller: JwtPayload): Promise<Device> {
    // Check if IMEI already exists
    const existingDevice = await this.deviceRepo.findOne({ where: { imei: input.imei } });
    if (existingDevice) {
      throw new ConflictException('Device with this IMEI already exists');
    }

    const device = this.deviceRepo.create();
    device.imei = input.imei;
    device.hwVersion = input.hwVersion ?? null;
    device.fwVersion = input.fwVersion ?? null;
    device.deviceId = input.deviceId ?? null;
    device.registrationStatus = input.registrationStatus ?? DeviceRegistrationStatus.PENDING;
    device.firstSeen = input.firstSeen ?? new Date();
    device.lastSeen = input.lastSeen ?? new Date();
    device.isActive = input.isActive ?? true;

    // Set tenant from caller context
    if (caller.tenantId) {
      device.tenantId = caller.tenantId;
    }

    return this.deviceRepo.save(device);
  }

  /**
   * Find all devices with optional filtering
   */
  async findAll(filter?: DeviceFilter, caller?: JwtPayload): Promise<Device[]> {
    const qb = this.deviceRepo.createQueryBuilder('device');

    // Apply filters
    if (filter?.registrationStatus) {
      qb.andWhere('device.registration_status = :registrationStatus', {
        registrationStatus: filter.registrationStatus,
      });
    }

    if (filter?.isActive !== undefined) {
      qb.andWhere('device.is_active = :isActive', { isActive: filter.isActive });
    }

    if (filter?.search) {
      qb.andWhere('device.imei ILIKE :search', { search: `%${filter.search}%` });
    }

    // Multi-tenant: non-super-admins only see their tenant's devices
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId != null) {
        qb.andWhere('device.tenant_id = :tenantId', { tenantId });
      } else {
        // Regular users without tenant context shouldn't see any devices
        return [];
      }
    }

    return qb.getMany();
  }

  /**
   * Find devices by vehicle ID
   * Returns the device currently assigned to the vehicle (if any)
   */
  async findByVehicle(vehicleId: number, caller?: JwtPayload): Promise<Device | null> {
    // First, verify the vehicle exists
    const vehicle = await this.vehicleRepo.findOne({
      where: { id: vehicleId },
      relations: ['currentDevice'],
    });

    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    // Ensure user has access to this vehicle's tenant
    if (caller && !TenantContext.isSuperAdmin()) {
      this.ensureTenantAllowedForVehicle(vehicle, caller);
    }

    // Vehicle has currentDevice relation - return it directly
    if (vehicle.currentDevice) {
      // Multi-tenant check
      if (!TenantContext.isSuperAdmin()) {
        const tenantId = TenantContext.getTenantId();
        if (tenantId != null && vehicle.currentDevice.tenantId !== tenantId) {
          throw new ForbiddenException('Not allowed to access this device');
        }
      }
      return vehicle.currentDevice;
    }

    return null;
  }

  /**
   * Find a device by ID
   */
  async findOne(id: number): Promise<Device> {
    const device = await this.deviceRepo.findOne({ where: { id } });
    if (!device) {
      throw new NotFoundException('Device not found');
    }

    // Ensure tenant allowed
    this.ensureTenantAllowed(device);

    return device;
  }

  /**
   * Update a device
   */
  async update(id: number, input: UpdateDeviceInput, caller: JwtPayload): Promise<Device> {
    const device = await this.deviceRepo.findOne({ where: { id } });
    if (!device) {
      throw new NotFoundException('Device not found');
    }

    // Ensure tenant allowed
    this.ensureTenantAllowed(device);

    // Update fields
    if (input.imei !== undefined) {
      // Check if new IMEI already exists (excluding current device)
      if (input.imei !== device.imei) {
        const existingDevice = await this.deviceRepo.findOne({ where: { imei: input.imei } });
        if (existingDevice) {
          throw new ConflictException('Device with this IMEI already exists');
        }
      }
      device.imei = input.imei;
    }

    if (input.hwVersion !== undefined) device.hwVersion = input.hwVersion;
    if (input.fwVersion !== undefined) device.fwVersion = input.fwVersion;
    if (input.deviceId !== undefined) device.deviceId = input.deviceId;
    if (input.registrationStatus !== undefined) device.registrationStatus = input.registrationStatus;
    if (input.lastSeen !== undefined) device.lastSeen = input.lastSeen;
    if (input.isActive !== undefined) device.isActive = input.isActive;

    return this.deviceRepo.save(device);
  }

  /**
   * Delete a device (hard delete - use with caution)
   * @deprecated Use softDelete instead
   */
  async delete(id: number, caller: JwtPayload): Promise<boolean> {
    const device = await this.deviceRepo.findOne({ where: { id } });
    if (!device) {
      throw new NotFoundException('Device not found');
    }

    // Ensure tenant allowed
    this.ensureTenantAllowed(device);

    // Only SUPER_ADMIN or device owner can delete
    if (caller.role !== 'super_admin' && caller.tenantId !== device.tenantId) {
      throw new ForbiddenException('You can only delete devices from your own tenant');
    }

    await this.deviceRepo.remove(device);
    return true;
  }

  /**
   * Soft delete a device (safe deletion)
   * Sets isActive to false instead of removing from database
   */
  async softDelete(id: number, caller: JwtPayload): Promise<boolean> {
    const device = await this.deviceRepo.findOne({ where: { id } });
    if (!device) {
      throw new NotFoundException('Device not found');
    }

    // Ensure tenant allowed
    this.ensureTenantAllowed(device);

    // Only SUPER_ADMIN or device owner can delete
    if (caller.role !== 'super_admin' && caller.tenantId !== device.tenantId) {
      throw new ForbiddenException('You can only delete devices from your own tenant');
    }

    // Soft delete: mark as inactive instead of removing
    device.isActive = false;
    device.registrationStatus = DeviceRegistrationStatus.DECOMMISSIONED;
    await this.deviceRepo.save(device);
    return true;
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
      where: { deviceId: device.id },
      order: { recordedAt: 'DESC' },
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

  /**
   * Ensure the current user has access to the vehicle's tenant
   */
  private ensureTenantAllowedForVehicle(vehicle: Vehicle, caller: JwtPayload): void {
    if (TenantContext.isSuperAdmin()) return;

    // Vehicle belongs to an operation, which belongs to a tenant
    // For now, we'll rely on the caller's tenant context
    const tenantId = TenantContext.getTenantId();
    if (tenantId == null) {
      throw new ForbiddenException('Not allowed to access this vehicle');
    }
  }
}
