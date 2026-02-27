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
import { VehiclesService } from './vehicles.service';
import { Vehicle, Device, Telemetry, Operation } from './types/vehicle.types';
import {
  CreateVehicleInput,
  UpdateVehicleInput,
  VehicleFilter,
  AssignDeviceToVehicleInput,
} from './types/vehicle.inputs';
import { Vehicle as VehicleEntity, VehicleStatus } from '../entities/vehicle.entity';
import { Operation as OperationEntity } from '../entities/operation.entity';
import { Device as DeviceEntity } from '../entities/device.entity';
import { Telemetry as TelemetryEntity } from '../entities/telemetry.entity';
import { Roles } from '../common/rbac/roles.decorator';
import { UserRole } from '../entities/user.entity';
import { Logger } from '@nestjs/common';

/**
 * Vehicles GraphQL Resolver
 *
 * Queries:
 * - vehicles(operationId: ID!, filter: VehicleFilter): [Vehicle!]!
 * - vehicle(id: ID!): Vehicle
 *
 * Mutations:
 * - createVehicle(input: CreateVehicleInput!): Vehicle!
 * - updateVehicle(id: ID!, input: UpdateVehicleInput!): Vehicle!
 * - deleteVehicle(id: ID!): Boolean!
 * - assignDeviceToVehicle(input: AssignDeviceToVehicleInput!): Vehicle!
 */
@Resolver(() => Vehicle)
export class VehiclesResolver {
  private readonly logger = new Logger(VehiclesResolver.name);

  constructor(
    private readonly vehiclesService: VehiclesService,
    @InjectRepository(OperationEntity)
    private readonly operationRepo: Repository<OperationEntity>,
    @InjectRepository(DeviceEntity)
    private readonly deviceRepo: Repository<DeviceEntity>,
    @InjectRepository(TelemetryEntity)
    private readonly telemetryRepo: Repository<TelemetryEntity>,
  ) {}

  /**
   * Query: Get vehicles for an operation with optional filtering
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => [Vehicle], { name: 'vehicles' })
  @Roles(UserRole.VIEWER, UserRole.OPERATOR, UserRole.ADMIN, UserRole.OWNER)
  async getVehicles(
    @Args('operationId', { type: () => ID }) operationId: number,
    @Args('filter', { type: () => VehicleFilter, nullable: true }) filter?: VehicleFilter,
  ): Promise<VehicleEntity[]> {
    // Convert GraphQL filter to ListVehicleDto
    const dto: any = { operationId };
    if (filter) {
      if (filter.status) dto.status = filter.status;
      if (filter.type) dto.type = filter.type;
      if (filter.search) dto.plate = filter.search;
    }
    return this.vehiclesService.findAll(dto);
  }

  /**
   * Query: Get a single vehicle by ID
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => Vehicle, { name: 'vehicle', nullable: true })
  @Roles(UserRole.VIEWER, UserRole.OPERATOR, UserRole.ADMIN, UserRole.OWNER)
  async getVehicle(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<VehicleEntity> {
    return this.vehiclesService.findOne(id);
  }

  /**
   * Mutation: Create a new vehicle
   * Accessible by: owner, admin
   */
  @Mutation(() => Vehicle, { name: 'createVehicle' })
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async createVehicle(
    @Args('input') input: CreateVehicleInput,
  ): Promise<VehicleEntity> {
    // Convert GraphQL input to CreateVehicleDto
    const dto: any = {
      operationId: input.operationId,
      plate: input.plate,
      model: input.model,
      year: input.year,
      type: input.type,
      color: input.color,
      chassis: input.chassis,
      currentDeviceId: input.currentDeviceId,
      status: input.status,
    };
    return this.vehiclesService.create(dto);
  }

  /**
   * Mutation: Update an existing vehicle
   * Accessible by: owner, admin
   */
  @Mutation(() => Vehicle, { name: 'updateVehicle' })
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async updateVehicle(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: UpdateVehicleInput,
  ): Promise<VehicleEntity> {
    const dto: any = {};
    if (input.plate !== undefined) dto.plate = input.plate;
    if (input.model !== undefined) dto.model = input.model;
    if (input.year !== undefined) dto.year = input.year;
    if (input.type !== undefined) dto.type = input.type;
    if (input.color !== undefined) dto.color = input.color;
    if (input.chassis !== undefined) dto.chassis = input.chassis;
    if (input.currentDeviceId !== undefined) dto.currentDeviceId = input.currentDeviceId;
    if (input.status !== undefined) dto.status = input.status;
    return this.vehiclesService.update(id, dto);
  }

  /**
   * Mutation: Delete a vehicle (hard delete)
   * Accessible by: owner, admin
   */
  @Mutation(() => Boolean, { name: 'deleteVehicle' })
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async deleteVehicle(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<boolean> {
    await this.vehiclesService.remove(id);
    return true;
  }

  /**
   * Mutation: Assign a device to a vehicle
   * Accessible by: owner, admin
   */
  @Mutation(() => Vehicle, { name: 'assignDeviceToVehicle' })
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async assignDeviceToVehicle(
    @Args('input') input: AssignDeviceToVehicleInput,
  ): Promise<VehicleEntity> {
    // Update vehicle's currentDeviceId
    const dto = { currentDeviceId: input.deviceId };
    return this.vehiclesService.update(input.vehicleId, dto);
  }

  /**
   * Field Resolver: operation do veículo
   */
  @ResolveField(() => Operation)
  async operation(@Parent() vehicle: VehicleEntity): Promise<OperationEntity> {
    // Se já carregado, retorna
    if (vehicle.operation) return vehicle.operation;
    const op = await this.operationRepo.findOne({ where: { id: vehicle.operationId } });
    if (!op) throw new Error(`Operation ${vehicle.operationId} not found`);
    return op;
  }

  /**
   * Field Resolver: currentDevice do veículo
   */
  @ResolveField(() => Device, { nullable: true })
  async currentDevice(@Parent() vehicle: VehicleEntity): Promise<DeviceEntity | null> {
    if (!vehicle.currentDeviceId) return null;
    if (vehicle.currentDevice) return vehicle.currentDevice;
    return this.deviceRepo.findOne({ where: { id: vehicle.currentDeviceId } });
  }

  /**
   * Field Resolver: latestTelemetry do veículo
   */
  @ResolveField(() => Telemetry, { nullable: true })
  async latestTelemetry(@Parent() vehicle: VehicleEntity): Promise<TelemetryEntity | null> {
    // Buscar a última telemetria pelo deviceId atual
    if (!vehicle.currentDeviceId) return null;
    const latest = await this.telemetryRepo.findOne({
      where: { deviceId: vehicle.currentDeviceId },
      order: { recordedAt: 'DESC' },
    });
    return latest || null;
  }
}