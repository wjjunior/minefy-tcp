import {
  Resolver,
  Query,
  Mutation,
  Args,
  ID,
  ResolveField,
  Parent,
  Context,
} from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { OperationsService } from './operations.service';
import { Operation, GeoJSONPoint, GeoJSONPolygon, OperationSettings } from './types/operation.types';
import { CreateOperationInput, UpdateOperationInput } from './types/operation.inputs';
import { PermissionGuard, ReadPermissionGuard, RequirePermissions } from './guards/permission.guard';
import { Permission } from '../common/rbac/permissions';
import { Operation as OperationEntity } from '../entities/operation.entity';
import { Vehicle } from '../entities/vehicle.entity';
import { Geofence } from '../entities/geofence.entity';
import { AlertRule } from '../entities/alert-rule.entity';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

interface GraphQLContext {
  req: {
    user?: {
      sub: number;
      tenantId: number | null;
      role: string;
      email: string;
    };
  };
}

/**
 * Operations GraphQL Resolver
 * 
 * Queries:
 * - operations: [Operation!]! - List all operations for the current tenant
 * - operation(id: ID!): Operation - Get a single operation by ID
 * 
 * Mutations:
 * - createOperation(input: CreateOperationInput!): Operation!
 * - updateOperation(id: ID!, input: UpdateOperationInput!): Operation!
 * - deleteOperation(id: ID!): Boolean!
 */
@Resolver(() => Operation)
export class OperationsResolver {
  constructor(
    private readonly operationsService: OperationsService,
    @InjectRepository(Vehicle)
    private readonly vehicleRepo: Repository<Vehicle>,
    @InjectRepository(Geofence)
    private readonly geofenceRepo: Repository<Geofence>,
    @InjectRepository(AlertRule)
    private readonly alertRuleRepo: Repository<AlertRule>,
  ) {}

  /**
   * Query: Get all operations for the current tenant
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => [Operation], { name: 'operations' })
  @UseGuards(ReadPermissionGuard)
  async getOperations(
    @Context() ctx: GraphQLContext,
  ): Promise<OperationEntity[]> {
    const user = ctx.req.user;
    if (!user?.tenantId) {
      return [];
    }
    return this.operationsService.findAll();
  }

  /**
   * Query: Get a single operation by ID
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => Operation, { name: 'operation', nullable: true })
  @UseGuards(ReadPermissionGuard)
  async getOperation(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<OperationEntity> {
    return this.operationsService.findOne(id);
  }

  /**
   * Mutation: Create a new operation
   * Accessible by: owner, admin
   * Validation:
   - center_point e area devem ser GeoJSON válidos
   - timezone deve ser IANA válido
   */
  @Mutation(() => Operation, { name: 'createOperation' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.OPERATION_CREATE)
  async createOperation(
    @Args('input') input: CreateOperationInput,
    @Context() ctx: GraphQLContext,
  ): Promise<OperationEntity> {
    const user = ctx.req.user;
    if (!user) {
      throw new Error('User not authenticated');
    }

    return this.operationsService.create(
      {
        name: input.name,
        type: input.type,
        address: input.address,
        contractId: input.contractId ? Number(input.contractId) : undefined,
        centerPoint: input.centerPoint as unknown as any,
        area: input.area as unknown as any,
        timezone: input.timezone,
        status: input.status,
        settings: input.settings as Record<string, unknown> | undefined,
      },
      {
        sub: user.sub,
        tenantId: user.tenantId,
        role: user.role as any,
        email: user.email,
        type: 'access',
      },
    );
  }

  /**
   * Mutation: Update an existing operation
   * Accessible by: owner, admin
   */
  @Mutation(() => Operation, { name: 'updateOperation' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.OPERATION_UPDATE)
  async updateOperation(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: UpdateOperationInput,
  ): Promise<OperationEntity> {
    const updateData: {
      name?: string;
      type?: OperationEntity['type'];
      address?: string;
      contractId?: number;
      centerPoint?: { type: 'Point'; coordinates: [number, number] };
      area?: { type: 'Polygon'; coordinates: number[][][] };
      timezone?: string;
      status?: OperationEntity['status'];
      settings?: Record<string, unknown>;
    } = {};

    if (input.name !== undefined) updateData.name = input.name;
    if (input.type !== undefined) updateData.type = input.type;
    if (input.address !== undefined) updateData.address = input.address;
    if (input.contractId !== undefined) updateData.contractId = Number(input.contractId);
    if (input.centerPoint !== undefined) updateData.centerPoint = input.centerPoint as unknown as any;
    if (input.area !== undefined) updateData.area = input.area as unknown as any;
    if (input.timezone !== undefined) updateData.timezone = input.timezone;
    if (input.status !== undefined) updateData.status = input.status;
    if (input.settings !== undefined) updateData.settings = input.settings as Record<string, unknown>;

    return this.operationsService.update(id, updateData);
  }

  /**
   * Mutation: Delete an operation (soft delete)
   * Accessible by: owner, admin
   * Returns: Boolean indicating success
   * Checks: Operation must not have active vehicles
   */
  @Mutation(() => Boolean, { name: 'deleteOperation' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.OPERATION_DELETE)
  async deleteOperation(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<boolean> {
    return this.operationsService.remove(id);
  }

  /**
   * Field resolver: vehicles
   * Returns all vehicles associated with this operation
   */
  @ResolveField(() => [Vehicle], { name: 'vehicles' })
  async resolveVehicles(
    @Parent() operation: OperationEntity,
  ): Promise<Vehicle[]> {
    return this.vehicleRepo.find({
      where: { operationId: operation.id },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Field resolver: geofences
   * Returns all geofences associated with this operation
   */
  @ResolveField(() => [Geofence], { name: 'geofences' })
  async resolveGeofences(
    @Parent() operation: OperationEntity,
  ): Promise<Geofence[]> {
    return this.geofenceRepo.find({
      where: { operationId: operation.id },
      order: { createdAt: 'DESC' },
    });
  }

  /**
   * Field resolver: alertRules
   * Returns all alert rules associated with this operation
   */
  @ResolveField(() => [AlertRule], { name: 'alertRules' })
  async resolveAlertRules(
    @Parent() operation: OperationEntity,
  ): Promise<AlertRule[]> {
    return this.alertRuleRepo.find({
      where: { operationId: operation.id },
      order: { createdAt: 'DESC' },
    });
  }
}
