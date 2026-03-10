import {
  Resolver,
  Query,
  Mutation,
  Args,
  ID,
  ResolveField,
  Parent,
} from '@nestjs/graphql';
import { UseGuards, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Vehicle, VehicleConnection } from './types/vehicle.types';
import { ListVehiclesInput, AssignDeviceToVehicleInput, CreateVehicleInput, UpdateVehicleInput } from './types/vehicle.inputs';
import { Vehicle as VehicleEntity, VehicleStatus, VehicleType } from '../entities/vehicle.entity';
import { Operation as OperationEntity } from '../entities/operation.entity';
import { Device as DeviceEntity } from '../entities/device.entity';
import { Operation as OperationGQL } from '../operations/types/operation.types';
import { Device as DeviceGQL } from '../devices/types/device.types';
import { Roles } from '../common/rbac/roles.decorator';
import { UserRole } from '../entities/user.entity';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import {
  applyFilters,
  applySorting,
  buildPaginatedResponse,
} from '../common/graphql/query.builder';

const VEHICLE_FILTER_FIELDS = {
  plate: { column: 'plate', type: 'string' as const },
  model: { column: 'model', type: 'string' as const },
  year: { column: 'year', type: 'number' as const },
  type: { column: 'type', type: 'enum' as const },
  color: { column: 'color', type: 'string' as const },
  status: { column: 'status', type: 'enum' as const },
  operationId: { column: 'operation_id', type: 'number' as const },
  currentDeviceId: { column: 'current_device_id', type: 'number' as const },
};

interface CallerInfo {
  sub: number;
  tenantId: number;
  role: UserRole;
  email: string;
}

/**
 * Vehicles GraphQL Resolver
 *
 * Queries:
 * - vehicles(input: ListVehiclesInput): VehicleConnection!
 * - vehicle(id: ID!): Vehicle
 *
 * Mutations:
 * - createVehicle(input: CreateVehicleInput!): Vehicle!
 * - updateVehicle(id: ID!, input: UpdateVehicleInput!): Vehicle!
 * - deleteVehicle(id: ID!): Vehicle!
 */
@UseGuards(JwtAuthGuard)
@Resolver(() => Vehicle)
export class VehiclesResolver {
  private readonly logger = new Logger(VehiclesResolver.name);

  constructor(
    @InjectRepository(VehicleEntity)
    private readonly vehicleRepo: Repository<VehicleEntity>,
    @InjectRepository(OperationEntity)
    private readonly operationRepo: Repository<OperationEntity>,
    @InjectRepository(DeviceEntity)
    private readonly deviceRepo: Repository<DeviceEntity>,
  ) {}

  private buildBaseQuery(caller?: CallerInfo) {
    const qb = this.vehicleRepo.createQueryBuilder('v');
    if (caller && caller.role !== UserRole.SUPER_ADMIN) {
      qb.innerJoin('v.operation', 'op', 'op.tenant_id = :tenantId', {
        tenantId: caller.tenantId,
      });
    }
    return qb;
  }

  /**
   * Query: Get vehicles with filtering and pagination
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => VehicleConnection, { name: 'vehicles' })
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER)
  async getVehicles(
    @Args('input', { type: () => ListVehiclesInput, nullable: true })
    input?: ListVehiclesInput,
    @CurrentUser() caller?: CallerInfo,
  ): Promise<VehicleConnection> {
    const qb = this.buildBaseQuery(caller);

    if (input?.filter) {
      if (input.filter.search) {
        // MNY-132: Expanded search with fuzzy matching on plate, model, year, color
        const searchTerm = input.filter.search.trim();
        
        // Check if search term is a year (4 digits)
        const yearMatch = searchTerm.match(/^\d{4}$/);
        
        if (yearMatch) {
          // Exact year match
          qb.andWhere('v.year = :year', { year: parseInt(searchTerm, 10) });
        } else {
          // Fuzzy search using trigram similarity on plate, model, and color
          // similarity() returns a value between 0 and 1, where 1 is exact match
          qb.andWhere(
            `(v.plate ILIKE :search OR 
              v.model ILIKE :search OR 
              v.color ILIKE :search OR
              similarity(v.plate, :exactSearch) > 0.3 OR
              similarity(v.model, :exactSearch) > 0.3 OR
              similarity(v.color, :exactSearch) > 0.3)`,
            {
              search: `%${searchTerm}%`,
              exactSearch: searchTerm,
            }
          );
        }
        
        const { search, ...restFilter } = input.filter;
        applyFilters(qb, 'v', restFilter as Record<string, unknown>, VEHICLE_FILTER_FIELDS);
      } else {
        applyFilters(qb, 'v', input.filter as Record<string, unknown>, VEHICLE_FILTER_FIELDS);
      }
    }

    applySorting(qb, 'v', input?.sort, VEHICLE_FILTER_FIELDS, { field: 'id', direction: 'ASC' });

    const result = await buildPaginatedResponse(qb, 'v', input?.pagination);

    return {
      edges: result.edges.map((edge) => ({
        node: this.mapToGraphQL(edge.node),
        cursor: edge.cursor,
      })),
      pageInfo: result.pageInfo,
    };
  }

  /**
   * Query: Get a single vehicle by ID
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => Vehicle, { name: 'vehicle', nullable: true })
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER)
  async getVehicle(
    @Args('id', { type: () => ID }) id: number,
    @CurrentUser() caller?: CallerInfo,
  ): Promise<Vehicle | null> {
    const qb = this.buildBaseQuery(caller);
    qb.andWhere('v.id = :id', { id });
    qb.leftJoinAndSelect('v.operation', 'operation');
    qb.leftJoinAndSelect('v.currentDevice', 'device');

    const vehicle = await qb.getOne();
    if (!vehicle) return null;

    return this.mapToGraphQL(vehicle);
  }

  /**
   * Mutation: Create a new vehicle
   * Accessible by: owner, admin
   */
  @Mutation(() => Vehicle, { name: 'createVehicle' })
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async createVehicle(
    @Args('input') input: CreateVehicleInput,
    @CurrentUser() caller?: CallerInfo,
  ): Promise<Vehicle> {
    if (caller && caller.role !== UserRole.SUPER_ADMIN) {
      const operation = await this.operationRepo.findOne({
        where: { id: input.operationId },
      });
      if (!operation || operation.tenantId !== caller.tenantId) {
        throw new BadRequestException('Invalid operation');
      }
    }

    const vehicle = this.vehicleRepo.create({
      ...input,
      status: input.status || VehicleStatus.ACTIVE,
    });

    const saved = await this.vehicleRepo.save(vehicle);
    return this.mapToGraphQL(Array.isArray(saved) ? saved[0] : saved);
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
    @CurrentUser() caller?: CallerInfo,
  ): Promise<Vehicle> {
    const qb = this.buildBaseQuery(caller);
    qb.andWhere('v.id = :id', { id });

    const vehicle = await qb.getOne();
    if (!vehicle) {
      throw new BadRequestException('Vehicle not found');
    }

    const cleanInput = Object.fromEntries(
      Object.entries(input).filter(([, v]) => v !== undefined),
    );
    Object.assign(vehicle, cleanInput);
    await this.vehicleRepo.save(vehicle);

    return this.mapToGraphQL(vehicle);
  }

  /**
   * Mutation: Delete a vehicle (soft delete - change status to inactive)
   * Accessible by: owner, admin
   */
  @Mutation(() => Vehicle, { name: 'deleteVehicle' })
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async deleteVehicle(
    @Args('id', { type: () => ID }) id: number,
    @CurrentUser() caller?: CallerInfo,
  ): Promise<Vehicle> {
    const qb = this.buildBaseQuery(caller);
    qb.andWhere('v.id = :id', { id });

    const vehicle = await qb.getOne();
    if (!vehicle) {
      throw new BadRequestException('Vehicle not found');
    }

    vehicle.status = VehicleStatus.INACTIVE;
    await this.vehicleRepo.save(vehicle);

    return this.mapToGraphQL(vehicle);
  }

  /**
   * Mutation: Assign a device to a vehicle
   * Accessible by: owner, admin
   */
  @Mutation(() => Vehicle, { name: 'assignDeviceToVehicle' })
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async assignDeviceToVehicle(
    @Args('input') input: AssignDeviceToVehicleInput,
  ): Promise<Vehicle> {
    const vehicle = await this.vehicleRepo.findOne({ where: { id: input.vehicleId } });
    if (!vehicle) {
      throw new BadRequestException('Vehicle not found');
    }

    const device = await this.deviceRepo.findOne({ where: { id: input.deviceId } });
    if (!device) {
      throw new BadRequestException('Device not found');
    }

    vehicle.currentDeviceId = input.deviceId;
    const saved = await this.vehicleRepo.save(vehicle);
    return this.mapToGraphQL(saved);
  }

  /**
   * Field Resolver: operation do veículo
   */
  @ResolveField(() => OperationGQL, { nullable: true })
  async operation(@Parent() vehicle: VehicleEntity): Promise<OperationEntity | null> {
    if (!vehicle.operationId) return null;
    if (vehicle.operation) return vehicle.operation;
    return this.operationRepo.findOne({ where: { id: vehicle.operationId } });
  }

  /**
   * Field Resolver: currentDevice do veículo
   */
  @ResolveField(() => DeviceGQL, { nullable: true })
  async currentDevice(@Parent() vehicle: VehicleEntity): Promise<DeviceEntity | null> {
    if (!vehicle.currentDeviceId) return null;
    if (vehicle.currentDevice) return vehicle.currentDevice;
    return this.deviceRepo.findOne({ where: { id: vehicle.currentDeviceId } });
  }

  private mapToGraphQL(vehicle: VehicleEntity): Vehicle {
    return {
      ...vehicle,
      operation: vehicle.operation as any,
      currentDevice: vehicle.currentDevice as any,
    };
  }
}