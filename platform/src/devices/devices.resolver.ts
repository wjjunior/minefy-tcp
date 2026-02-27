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
import { PermissionGuard, RequirePermissions } from '../operations/guards/permission.guard';
import { Permission } from '../common/rbac/permissions';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/jwt.strategy';
import { Device as DeviceEntity } from '../entities/device.entity';
import { Vehicle as VehicleEntity } from '../entities/vehicle.entity';
import { Telemetry as TelemetryEntity } from '../entities/telemetry.entity';
import { Tenant as TenantEntity } from '../entities/tenant.entity';

@Resolver(() => Device)
export class DevicesResolver {
  constructor(
    private readonly devicesService: DevicesService,
    @InjectRepository(VehicleEntity) private readonly vehicleRepo: Repository<VehicleEntity>,
    @InjectRepository(TelemetryEntity) private readonly telemetryRepo: Repository<TelemetryEntity>,
    @InjectRepository(TenantEntity) private readonly tenantRepo: Repository<TenantEntity>,
  ) {}

  // ==================== QUERIES ====================

  @Query(() => [Device], { name: 'devices' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.DEVICE_READ)
  async getDevices(
    @Args('filter', { nullable: true }) filter?: DeviceFilter,
    @CurrentUser() user?: JwtPayload,
  ): Promise<Device[]> {
    const devices = await this.devicesService.findAll(filter, user);
    if (!Array.isArray(devices)) return [];
    return devices.map(device => this.toGraphQLDevice(device));
  }

  @Query(() => Device, { name: 'device' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.DEVICE_READ)
  async getDevice(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<Device> {
    const device = await this.devicesService.findOne(id);
    return this.toGraphQLDevice(device);
  }

  @Query(() => [Device], { name: 'devicesByVehicle' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.DEVICE_READ)
  async getDevicesByVehicle(
    @Args('vehicleId', { type: () => ID }) vehicleId: number,
    @CurrentUser() user?: JwtPayload,
  ): Promise<Device[]> {
    const devices = await this.devicesService.findByVehicle(vehicleId, user);
    if (!Array.isArray(devices)) return [];
    return devices.map(device => this.toGraphQLDevice(device));
  }

  // ==================== MUTATIONS ====================

  @Mutation(() => Device, { name: 'createDevice' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.DEVICE_ACTIVATE)
  async createDevice(
    @Args('input') input: CreateDeviceInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<Device> {
    const device = await this.devicesService.create(input, user);
    return this.toGraphQLDevice(device);
  }

  @Mutation(() => Device, { name: 'updateDevice' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.DEVICE_ACTIVATE)
  async updateDevice(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: UpdateDeviceInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<Device> {
    const device = await this.devicesService.update(id, input, user);
    return this.toGraphQLDevice(device);
  }

  @Mutation(() => Boolean, { name: 'deleteDevice' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.DEVICE_SUSPEND)
  async deleteDevice(
    @Args('id', { type: () => ID }) id: number,
    @CurrentUser() user: JwtPayload,
  ): Promise<boolean> {
    return this.devicesService.delete(id, user);
  }

  // ==================== FIELD RESOLVERS ====================

  @ResolveField(() => Vehicle, { nullable: true })
  async vehicle(@Parent() device: DeviceEntity): Promise<VehicleEntity | null> {
    // Find vehicle where this device is the current device
    return this.vehicleRepo.findOne({
      where: { currentDeviceId: device.id },
      select: ['id', 'plate', 'model', 'year', 'type', 'status'],
    });
  }

  @ResolveField(() => Telemetry, { nullable: true })
  async latestTelemetry(@Parent() device: DeviceEntity): Promise<TelemetryEntity | null> {
    return this.devicesService.getLatestTelemetry(device.id);
  }

  @ResolveField(() => Tenant, { nullable: true })
  async tenant(@Parent() device: DeviceEntity): Promise<TenantEntity | null> {
    if (!device.tenantId) {
      return null;
    }
    return this.tenantRepo.findOne({
      where: { id: device.tenantId },
      select: ['id', 'name', 'cnpj', 'email'],
    });
  }

  // ==================== HELPER METHODS ====================

  private toGraphQLDevice(device: DeviceEntity): Device {
    return {
      ...device,
    } as Device;
  }
}