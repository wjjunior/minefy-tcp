import {
  Resolver,
  Query,
  Mutation,
  Args,
  ID,
  ResolveField,
  Parent,
} from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DevicesService } from './devices.service';
import { Device, Vehicle, Telemetry, Tenant } from './types/device.types';
import { CreateDeviceInput, UpdateDeviceInput, DeviceFilter } from './types/device.inputs';
import { PermissionGuard, ReadPermissionGuard, RequirePermissions } from '../operations/guards/permission.guard';
import { Permission } from '../common/rbac/permissions';
import { Device as DeviceEntity } from '../entities/device.entity';
import { Vehicle as VehicleEntity } from '../entities/vehicle.entity';
import { Telemetry as TelemetryEntity } from '../entities/telemetry.entity';
import { Tenant as TenantEntity } from '../entities/tenant.entity';
import { JwtPayload } from '../auth/jwt.strategy';
import { Logger } from '@nestjs/common';

@Resolver(() => Device)
export class DevicesResolver {
  private readonly logger = new Logger(DevicesResolver.name);

  constructor(
    private readonly devicesService: DevicesService,
    @InjectRepository(VehicleEntity)
    private readonly vehicleRepo: Repository<VehicleEntity>,
    @InjectRepository(TenantEntity)
    private readonly tenantRepo: Repository<TenantEntity>,
    @InjectRepository(TelemetryEntity)
    private readonly telemetryRepo: Repository<TelemetryEntity>,
  ) {}

  /**
   * Query: Get all devices for the current tenant
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => [Device], { name: 'devices' })
  @UseGuards(ReadPermissionGuard)
  async getDevices(
    @Args('filter', { type: () => DeviceFilter, nullable: true }) filter?: DeviceFilter,
  ): Promise<DeviceEntity[]> {
    // TODO: extract caller from context
    return this.devicesService.findAll(filter);
  }

  /**
   * Query: Get a single device by ID
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => Device, { name: 'device', nullable: true })
  @UseGuards(ReadPermissionGuard)
  async getDevice(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<DeviceEntity> {
    return this.devicesService.findOne(id);
  }

  /**
   * Query: Get device associated with a vehicle
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => Device, { name: 'devicesByVehicle', nullable: true })
  @UseGuards(ReadPermissionGuard)
  async getDevicesByVehicle(
    @Args('vehicleId', { type: () => ID }) vehicleId: number,
  ): Promise<DeviceEntity | null> {
    // TODO: extract caller from context
    return this.devicesService.findByVehicle(vehicleId);
  }

  /**
   * Mutation: Create a new device
   * Accessible by: admin, owner
   */
  @Mutation(() => Device, { name: 'createDevice' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.DEVICE_CREATE)
  async createDevice(
    @Args('input') input: CreateDeviceInput,
  ): Promise<DeviceEntity> {
    // TODO: extract caller from context
    const caller = {} as JwtPayload; // placeholder
    return this.devicesService.create(input, caller);
  }

  /**
   * Mutation: Update an existing device
   * Accessible by: admin, owner
   */
  @Mutation(() => Device, { name: 'updateDevice' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.DEVICE_UPDATE)
  async updateDevice(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: UpdateDeviceInput,
  ): Promise<DeviceEntity> {
    // TODO: extract caller from context
    const caller = {} as JwtPayload; // placeholder
    return this.devicesService.update(id, input, caller);
  }

  /**
   * Mutation: Delete a device
   * Accessible by: admin, owner
   */
  @Mutation(() => Boolean, { name: 'deleteDevice' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.DEVICE_DELETE)
  async deleteDevice(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<boolean> {
    // TODO: extract caller from context
    const caller = {} as JwtPayload; // placeholder
    return this.devicesService.delete(id, caller);
  }

  /**
   * Field Resolver: Get vehicle for a device
   */
  @ResolveField(() => Vehicle, { name: 'vehicle', nullable: true })
  async vehicle(@Parent() device: DeviceEntity): Promise<VehicleEntity | null> {
    const vehicle = await this.vehicleRepo.findOne({
      where: { currentDeviceId: device.id },
    });
    return vehicle || null;
  }

  /**
   * Field Resolver: Get tenant for a device
   */
  @ResolveField(() => Tenant, { name: 'tenant', nullable: true })
  async tenant(@Parent() device: DeviceEntity): Promise<TenantEntity | null> {
    if (!device.tenantId) return null;
    const tenant = await this.tenantRepo.findOne({
      where: { id: device.tenantId },
    });
    return tenant || null;
  }

  /**
   * Field Resolver: Get latest telemetry for a device
   */
  @ResolveField(() => Telemetry, { name: 'latestTelemetry', nullable: true })
  async latestTelemetry(@Parent() device: DeviceEntity): Promise<TelemetryEntity | null> {
    return this.devicesService.getLatestTelemetry(device.id);
  }
}
