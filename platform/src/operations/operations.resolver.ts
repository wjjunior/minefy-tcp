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
import { OperationsService } from './operations.service';
import { Operation } from './types/operation.types';
import { Vehicle } from '../vehicles/types/vehicle.types';
import { Geofence } from '../geofences/types/geofence.types';
import { AlertRule } from '../alert-rules/types/alert-rule.types';
import { CreateOperationInput, UpdateOperationInput } from './types/operation.inputs';
import { PermissionGuard, ReadPermissionGuard, RequirePermissions } from './guards/permission.guard';
import { Permission } from '../common/rbac/permissions';
import {
  Operation as OperationEntity,
  OperationType,
  OperationStatus,
} from '../entities/operation.entity';
import { Geofence as GeofenceEntity } from '../entities/geofence.entity';
import { AlertRule as AlertRuleEntity } from '../entities/alert-rule.entity';
import { Logger } from '@nestjs/common';
import { VehicleLoader } from '../graphql/loaders/vehicle.loader';

/**
 * Validate GeoJSON Point
 */
function isValidGeoJSONPoint(obj: unknown): obj is { type: 'Point'; coordinates: [number, number] } {
  if (typeof obj !== 'object' || obj === null) return false;
  const point = obj as Record<string, unknown>;
  if (point.type !== 'Point') return false;
  if (!Array.isArray(point.coordinates)) return false;
  if (point.coordinates.length !== 2) return false;
  const [lng, lat] = point.coordinates;
  if (typeof lng !== 'number' || typeof lat !== 'number') return false;
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return false;
  return true;
}

/**
 * Validate GeoJSON Polygon
 */
function isValidGeoJSONPolygon(obj: unknown): obj is { type: 'Polygon'; coordinates: number[][][] } {
  if (typeof obj !== 'object' || obj === null) return false;
  const polygon = obj as Record<string, unknown>;
  if (polygon.type !== 'Polygon') return false;
  if (!Array.isArray(polygon.coordinates)) return false;
  // Basic validation - should be an array of linear rings
  if (polygon.coordinates.length === 0) return false;
  for (const ring of polygon.coordinates) {
    if (!Array.isArray(ring)) return false;
    if (ring.length < 4) return false; // Minimum 4 points for a closed polygon
    for (const coord of ring) {
      if (!Array.isArray(coord) || coord.length !== 2) return false;
      const [lng, lat] = coord;
      if (typeof lng !== 'number' || typeof lat !== 'number') return false;
      if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return false;
    }
  }
  return true;
}

/**
 * Operations GraphQL Resolver
 *
 * Queries:
 * - operations: [Operation!]! (filtered by tenant)
 * - operation(id: ID!): Operation
 *
 * Mutations:
 * - createOperation(input: CreateOperationInput!): Operation!
 * - updateOperation(id: ID!, input: UpdateOperationInput!): Operation!
 * - deleteOperation(id: ID!): Boolean!
 */
@Resolver(() => Operation)
export class OperationsResolver {
  private readonly logger = new Logger(OperationsResolver.name);

  constructor(
    private readonly operationsService: OperationsService,
    @InjectRepository(GeofenceEntity)
    private readonly geofenceRepo: Repository<GeofenceEntity>,
    @InjectRepository(AlertRuleEntity)
    private readonly alertRuleRepo: Repository<AlertRuleEntity>,
    private readonly vehicleLoader: VehicleLoader,
  ) {}

  /**
   * Safely parse JSON string with error handling
   */
  private safeJsonParse<T>(jsonString: string, fieldName: string): T {
    try {
      return JSON.parse(jsonString) as T;
    } catch (error) {
      throw new Error(`Invalid JSON in ${fieldName}: ${(error as Error).message}`);
    }
  }

  /**
   * Query: Get all operations for the current tenant
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => [Operation], { name: 'operations' })
  @UseGuards(ReadPermissionGuard)
  async getOperations(): Promise<OperationEntity[]> {
    return this.operationsService.findAll({});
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
   * Validate CreateOperationInput
   */
  private validateCreateInput(input: CreateOperationInput): void {
    // Validate name is not empty
    if (!input.name || input.name.trim().length === 0) {
      throw new Error('Name is required and cannot be empty');
    }

    // Validate type is valid
    if (!Object.values(OperationType).includes(input.type)) {
      throw new Error(`Invalid operation type: ${input.type}`);
    }

    // Validate status is valid
    if (input.status && !Object.values(OperationStatus).includes(input.status)) {
      throw new Error(`Invalid operation status: ${input.status}`);
    }

    // Validate timezone (delegates to the service, which uses Intl.DateTimeFormat
    // so every current IANA zone is accepted without a hardcoded allow-list).
    if (!input.timezone || !this.operationsService.isValidTimezone(input.timezone)) {
      throw new Error(`Invalid timezone: ${input.timezone}. Must be a valid IANA timezone.`);
    }

    // Validate center_point if provided
    if (input.centerPoint !== undefined && input.centerPoint !== null) {
      if (!isValidGeoJSONPoint(input.centerPoint)) {
        throw new Error('Invalid center_point: must be a valid GeoJSON Point');
      }
    }

    // Validate area if provided
    if (input.area !== undefined && input.area !== null) {
      if (!isValidGeoJSONPolygon(input.area)) {
        throw new Error('Invalid area: must be a valid GeoJSON Polygon');
      }
    }
  }

  /**
   * Validate UpdateOperationInput
   */
  private validateUpdateInput(input: UpdateOperationInput): void {
    // Validate name is not empty if provided
    if (input.name !== undefined && input.name.trim().length === 0) {
      throw new Error('Name cannot be empty');
    }

    // Validate type is valid if provided
    if (input.type !== undefined && !Object.values(OperationType).includes(input.type)) {
      throw new Error(`Invalid operation type: ${input.type}`);
    }

    // Validate status is valid if provided
    if (input.status !== undefined && !Object.values(OperationStatus).includes(input.status)) {
      throw new Error(`Invalid operation status: ${input.status}`);
    }

    // Validate timezone if provided (delegates to the service, which uses
    // Intl.DateTimeFormat so every current IANA zone is accepted).
    if (input.timezone !== undefined && !this.operationsService.isValidTimezone(input.timezone)) {
      throw new Error(`Invalid timezone: ${input.timezone}. Must be a valid IANA timezone.`);
    }

    // Validate center_point if provided
    if (input.centerPoint !== undefined && input.centerPoint !== null) {
      if (!isValidGeoJSONPoint(input.centerPoint)) {
        throw new Error('Invalid center_point: must be a valid GeoJSON Point');
      }
    }

    // Validate area if provided
    if (input.area !== undefined && input.area !== null) {
      if (!isValidGeoJSONPolygon(input.area)) {
        throw new Error('Invalid area: must be a valid GeoJSON Polygon');
      }
    }
  }

  /**
   * Mutation: Create a new operation
   * Accessible by: admin, owner
   * Validation:
   * - Name must not be empty
   * - Type must be valid
   * - Status must be valid
   * - Timezone must be valid IANA timezone
   * - Center_point must be valid GeoJSON Point
   * - Area must be valid GeoJSON Polygon
   */
  @Mutation(() => Operation, { name: 'createOperation' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.OPERATION_CREATE)
  async createOperation(
    @Args('input') input: CreateOperationInput,
  ): Promise<OperationEntity> {
    this.validateCreateInput(input);

    const dto = {
      name: input.name,
      type: input.type,
      address: input.address,
      contractId: input.contractId ? Number(input.contractId) : undefined,
      timezone: input.timezone,
      status: input.status,
      centerPoint: input.centerPoint as unknown as { type: 'Point'; coordinates: [number, number] } | undefined,
      area: input.area as unknown as { type: 'Polygon'; coordinates: number[][][] } | undefined,
      settings: input.settings as unknown as Record<string, unknown> | undefined,
    };

    // Create a minimal JwtPayload for the service
    const caller = {
      sub: 0,
      tenantId: 0, // Will be set by TenantContext in service
      role: '' as any,
      email: '',
      type: 'access' as const,
    };

    return this.operationsService.create(dto, caller);
  }

  /**
   * Mutation: Update an existing operation
   * Accessible by: admin, owner
   */
  @Mutation(() => Operation, { name: 'updateOperation' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.OPERATION_UPDATE)
  async updateOperation(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: UpdateOperationInput,
  ): Promise<OperationEntity> {
    this.validateUpdateInput(input);

    const dto: Record<string, unknown> = {};

    if (input.name !== undefined) dto.name = input.name;
    if (input.type !== undefined) dto.type = input.type;
    if (input.address !== undefined) dto.address = input.address;
    if (input.contractId !== undefined) dto.contractId = Number(input.contractId);
    if (input.timezone !== undefined) dto.timezone = input.timezone;
    if (input.status !== undefined) dto.status = input.status;
    if (input.centerPoint !== undefined) {
      dto.centerPoint = input.centerPoint as unknown as { type: 'Point'; coordinates: [number, number] } | null;
    }
    if (input.area !== undefined) {
      dto.area = input.area as unknown as { type: 'Polygon'; coordinates: number[][][] } | null;
    }
    if (input.settings !== undefined) {
      dto.settings = input.settings ? (input.settings as unknown as Record<string, unknown>) : null;
    }

    return this.operationsService.update(id, dto);
  }

  /**
   * Mutation: Delete an operation (soft delete)
   * Accessible by: admin, owner
   * - Performs soft delete (sets deleted_at)
   * - Logs warning if vehicles are linked
   */
  @Mutation(() => Boolean, { name: 'deleteOperation' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.OPERATION_DELETE)
  async deleteOperation(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<boolean> {
    // Check for linked vehicles using the loader
    const vehicles = await this.vehicleLoader.loadByOperationId(id);
    if (vehicles.length > 0) {
      this.logger.warn(`Operation ${id} has ${vehicles.length} vehicles linked. Proceeding with soft delete.`);
    }

    await this.operationsService.softDelete(id);
    return true;
  }

  /**
   * Field Resolver: Get vehicles for an operation
   * Uses DataLoader to batch and cache queries
   */
  @ResolveField(() => [Vehicle], { name: 'vehicles' })
  async resolveVehicles(@Parent() operation: OperationEntity) {
    this.logger.debug(`Resolving vehicles for operation ${operation.id} using DataLoader`);
    return this.vehicleLoader.loadByOperationId(operation.id);
  }

  /**
   * Field Resolver: Get geofences for an operation
   */
  @ResolveField(() => [Geofence], { name: 'geofences' })
  async resolveGeofences(@Parent() operation: OperationEntity): Promise<GeofenceEntity[]> {
    return this.geofenceRepo.find({ where: { operationId: operation.id } });
  }

  /**
   * Field Resolver: Get alert rules for an operation
   */
  @ResolveField(() => [AlertRule], { name: 'alertRules' })
  async resolveAlertRules(@Parent() operation: OperationEntity): Promise<AlertRuleEntity[]> {
    return this.alertRuleRepo.find({ where: { operationId: operation.id } });
  }
}
