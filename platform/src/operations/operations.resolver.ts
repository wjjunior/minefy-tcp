import {
  Resolver,
  Query,
  Mutation,
  Args,
  ID,
  ResolveField,
  Parent,
<<<<<<< HEAD
} from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OperationsService } from './operations.service';
import { Operation, Vehicle, Geofence, AlertRule } from './types/operation.types';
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

// IANA timezone validation - common timezones
const VALID_TIMEZONES = new Set([
  'UTC',
  'America/Sao_Paulo',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'America/Toronto',
  'America/Mexico_City',
  'America/Buenos_Aires',
  'America/Santiago',
  'America/Lima',
  'America/Bogota',
  'America/Caracas',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Madrid',
  'Europe/Rome',
  'Europe/Amsterdam',
  'Europe/Stockholm',
  'Europe/Oslo',
  'Europe/Copenhagen',
  'Europe/Helsinki',
  'Europe/Zurich',
  'Europe/Vienna',
  'Europe/Prague',
  'Europe/Warsaw',
  'Europe/Budapest',
  'Europe/Bucharest',
  'Europe/Sofia',
  'Europe/Athens',
  'Europe/Istanbul',
  'Europe/Moscow',
  'Europe/Lisbon',
  'Europe/Dublin',
  'Europe/Brussels',
  'Asia/Tokyo',
  'Asia/Shanghai',
  'Asia/Hong_Kong',
  'Asia/Singapore',
  'Asia/Seoul',
  'Asia/Bangkok',
  'Asia/Jakarta',
  'Asia/Manila',
  'Asia/Kuala_Lumpur',
  'Asia/Ho_Chi_Minh',
  'Asia/Dubai',
  'Asia/Mumbai',
  'Asia/Delhi',
  'Asia/Karachi',
  'Asia/Dhaka',
  'Asia/Colombo',
  'Asia/Kathmandu',
  'Asia/Thimphu',
  'Asia/Male',
  'Asia/Kuwait',
  'Asia/Riyadh',
  'Asia/Tehran',
  'Asia/Baghdad',
  'Asia/Jerusalem',
  'Asia/Beirut',
  'Asia/Damascus',
  'Asia/Amman',
  'Asia/Auckland',
  'Asia/Sydney',
  'Asia/Melbourne',
  'Asia/Brisbane',
  'Asia/Perth',
  'Asia/Adelaide',
  'Asia/Darwin',
  'Asia/Hobart',
  'Asia/Canberra',
  'Asia/Wellington',
  'Asia/Fiji',
  'Asia/Guam',
  'Pacific/Honolulu',
  'Pacific/Auckland',
  'Pacific/Fiji',
  'Pacific/Guam',
  'Pacific/Samoa',
  'Pacific/Tahiti',
  'Pacific/Noumea',
  'Pacific/Port_Moresby',
  'Pacific/Suva',
  'Africa/Cairo',
  'Africa/Johannesburg',
  'Africa/Lagos',
  'Africa/Nairobi',
  'Africa/Casablanca',
  'Africa/Tunis',
  'Africa/Algiers',
  'Africa/Tripoli',
  'Africa/Khartoum',
  'Africa/Addis_Ababa',
  'Africa/Dar_es_Salaam',
  'Africa/Kampala',
  'Africa/Kigali',
  'Africa/Bujumbura',
  'Africa/Maputo',
  'Africa/Harare',
  'Africa/Lusaka',
  'Africa/Windhoek',
  'Africa/Gaborone',
  'Africa/Maseru',
  'Africa/Mbabane',
  'Africa/Luanda',
  'Africa/Kinshasa',
  'Africa/Brazzaville',
  'Africa/Libreville',
  'Africa/Malabo',
  'Africa/Niamey',
  'Africa/Ouagadougou',
  'Africa/Accra',
  'Africa/Lome',
  'Africa/Porto-Novo',
  'Africa/Lagos',
  'Africa/Yaounde',
  'Africa/Douala',
  'Africa/Bangui',
  'Africa/Ndjamena',
  'Africa/Bamako',
  'Africa/Dakar',
  'Africa/Banjul',
  'Africa/Conakry',
  'Africa/Freetown',
  'Africa/Monrovia',
  'Africa/Abidjan',
  'Africa/Yamoussoukro',
  'Australia/Sydney',
  'Australia/Melbourne',
  'Australia/Brisbane',
  'Australia/Perth',
  'Australia/Adelaide',
  'Australia/Darwin',
  'Australia/Hobart',
  'Australia/Canberra',
]);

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
=======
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
>>>>>>> 75462b4 (feat(MNY-90): Implement GeofenceDetectionService with real-time entry/exit detection)
}

/**
 * Operations GraphQL Resolver
<<<<<<< HEAD
 *
 * Queries:
 * - operations: [Operation!]! (filtered by tenant)
 * - operation(id: ID!): Operation
 *
=======
 * 
 * Queries:
 * - operations: [Operation!]! - List all operations for the current tenant
 * - operation(id: ID!): Operation - Get a single operation by ID
 * 
>>>>>>> 75462b4 (feat(MNY-90): Implement GeofenceDetectionService with real-time entry/exit detection)
 * Mutations:
 * - createOperation(input: CreateOperationInput!): Operation!
 * - updateOperation(id: ID!, input: UpdateOperationInput!): Operation!
 * - deleteOperation(id: ID!): Boolean!
 */
@Resolver(() => Operation)
export class OperationsResolver {
<<<<<<< HEAD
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
=======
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
>>>>>>> 75462b4 (feat(MNY-90): Implement GeofenceDetectionService with real-time entry/exit detection)
   * Query: Get all operations for the current tenant
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => [Operation], { name: 'operations' })
  @UseGuards(ReadPermissionGuard)
<<<<<<< HEAD
  async getOperations(): Promise<OperationEntity[]> {
    return this.operationsService.findAll({});
=======
  async getOperations(
    @Context() ctx: GraphQLContext,
  ): Promise<OperationEntity[]> {
    const user = ctx.req.user;
    if (!user?.tenantId) {
      return [];
    }
    return this.operationsService.findAll();
>>>>>>> 75462b4 (feat(MNY-90): Implement GeofenceDetectionService with real-time entry/exit detection)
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
<<<<<<< HEAD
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

    // Validate timezone
    if (!input.timezone || !VALID_TIMEZONES.has(input.timezone)) {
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

    // Validate timezone if provided
    if (input.timezone !== undefined && !VALID_TIMEZONES.has(input.timezone)) {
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
=======
   * Mutation: Create a new operation
   * Accessible by: owner, admin
   * Validation:
   - center_point e area devem ser GeoJSON válidos
   - timezone deve ser IANA válido
>>>>>>> 75462b4 (feat(MNY-90): Implement GeofenceDetectionService with real-time entry/exit detection)
   */
  @Mutation(() => Operation, { name: 'createOperation' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.OPERATION_CREATE)
  async createOperation(
    @Args('input') input: CreateOperationInput,
<<<<<<< HEAD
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
      settings: input.settings ? this.safeJsonParse<Record<string, unknown>>(input.settings, 'settings') : undefined,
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
=======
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
>>>>>>> 75462b4 (feat(MNY-90): Implement GeofenceDetectionService with real-time entry/exit detection)
  }

  /**
   * Mutation: Update an existing operation
<<<<<<< HEAD
   * Accessible by: admin, owner
=======
   * Accessible by: owner, admin
>>>>>>> 75462b4 (feat(MNY-90): Implement GeofenceDetectionService with real-time entry/exit detection)
   */
  @Mutation(() => Operation, { name: 'updateOperation' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.OPERATION_UPDATE)
  async updateOperation(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: UpdateOperationInput,
  ): Promise<OperationEntity> {
<<<<<<< HEAD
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
      dto.settings = input.settings ? this.safeJsonParse<Record<string, unknown>>(input.settings, 'settings') : null;
    }

    return this.operationsService.update(id, dto);
=======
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
>>>>>>> 75462b4 (feat(MNY-90): Implement GeofenceDetectionService with real-time entry/exit detection)
  }

  /**
   * Mutation: Delete an operation (soft delete)
<<<<<<< HEAD
   * Accessible by: admin, owner
   * - Performs soft delete (sets deleted_at)
   * - Logs warning if vehicles are linked
=======
   * Accessible by: owner, admin
   * Returns: Boolean indicating success
   * Checks: Operation must not have active vehicles
>>>>>>> 75462b4 (feat(MNY-90): Implement GeofenceDetectionService with real-time entry/exit detection)
   */
  @Mutation(() => Boolean, { name: 'deleteOperation' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.OPERATION_DELETE)
  async deleteOperation(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<boolean> {
<<<<<<< HEAD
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
=======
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
>>>>>>> 75462b4 (feat(MNY-90): Implement GeofenceDetectionService with real-time entry/exit detection)
  }
}
