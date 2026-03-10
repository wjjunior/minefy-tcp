import {
  Resolver,
  Query,
  Args,
  ID,
  Subscription,
  ResolveField,
  Parent,
} from '@nestjs/graphql';
import { UseGuards, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VehicleOnMap, VehicleDetails, VehicleClickEvent, VehiclePosition } from './types/map.types';
import { MapFilterInput, VehiclePositionInput } from './types/map-filter.input';
import { Vehicle, VehicleStatus } from '../entities/vehicle.entity';
import { Operation } from '../entities/operation.entity';
import { Telemetry } from '../entities/telemetry.entity';
import { Roles } from '../common/rbac/roles.decorator';
import { UserRole } from '../entities/user.entity';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RedisPubSubService } from '../graphql/pubsub/redis-pubsub.service';

interface CallerInfo {
  sub: number;
  tenantId: number;
  role: UserRole;
  email: string;
}

/**
 * Map GraphQL Resolver
 *
 * Queries:
 * - vehiclesOnMap(filter: MapFilterInput): [VehicleOnMap!]!
 * - vehicleDetails(id: ID!): VehicleDetails
 *
 * Subscriptions:
 * - vehicleClicked(vehicleId: ID!): VehicleClickEvent!
 */
@UseGuards(JwtAuthGuard)
@Resolver(() => VehicleOnMap)
export class MapResolver {
  private readonly logger = new Logger(MapResolver.name);

  constructor(
    @InjectRepository(Vehicle)
    private readonly vehicleRepo: Repository<Vehicle>,
    @InjectRepository(Operation)
    private readonly operationRepo: Repository<Operation>,
    @InjectRepository(Telemetry)
    private readonly telemetryRepo: Repository<Telemetry>,
    private readonly redisPubSubService: RedisPubSubService,
  ) {}

  /**
   * Query: Get vehicles on map with filtering
   * - Filters by bounding box (PostGIS)
   * - Filters by operation, status, type
   * - Returns lightweight data for map markers
   *
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => [VehicleOnMap], { name: 'vehiclesOnMap' })
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER)
  async getVehiclesOnMap(
    @Args('filter', { type: () => MapFilterInput, nullable: true })
    filter?: MapFilterInput,
    @CurrentUser() caller?: CallerInfo,
  ): Promise<VehicleOnMap[]> {
    // Build base query with joins
    const qb = this.vehicleRepo.createQueryBuilder('v');
    
    // Join with operation for tenant filtering
    qb.innerJoin('v.operation', 'op');
    
    // Join with latest telemetry that has GPS coordinates
    qb.leftJoin(
      (subQb) => {
        return subQb
          .select('t.*')
          .from(Telemetry, 't')
          .innerJoin(
            (subQb2) => {
              return subQb2
                .select('device_id', 'device_id')
                .addSelect('MAX(recorded_at)', 'max_recorded_at')
                .from('telemetry', 't2')
                .where('t2.latitude IS NOT NULL AND t2.longitude IS NOT NULL')
                .groupBy('device_id');
            },
            'latest',
            't.device_id = latest.device_id AND t.recorded_at = latest.max_recorded_at',
          );
      },
      'latest_telemetry',
      'latest_telemetry.device_id = v.current_device_id',
    );

    // Add position columns
    qb.addSelect('latest_telemetry.latitude', 'latitude');
    qb.addSelect('latest_telemetry.longitude', 'longitude');
    qb.addSelect('latest_telemetry.speed', 'speed');
    qb.addSelect('latest_telemetry.direction', 'direction');
    qb.addSelect('latest_telemetry.recorded_at', 'recorded_at');

    // Tenant filter (not super admin)
    if (caller && caller.role !== UserRole.SUPER_ADMIN) {
      qb.andWhere('op.tenant_id = :tenantId', { tenantId: caller.tenantId });
    }

    // Bounding box filter using PostGIS (MNY-127)
    // ST_Within(geometry, envelope) checks if a geometry is completely inside a bounding box
    // ST_MakeEnvelope creates a rectangular polygon from min/max coordinates (SRID 4326 = WGS84)
    // This filters vehicles to only those within the map's visible viewport
    if (filter?.boundingBox) {
      const { minLat, minLng, maxLat, maxLng } = filter.boundingBox;
      qb.andWhere(
        `ST_Within(
          latest_telemetry.position::geometry,
          ST_MakeEnvelope(:minLng, :minLat, :maxLng, :maxLat, 4326)
        )`,
        { minLng, minLat, maxLng, maxLat },
      );
    }

    // Operation filter
    if (filter?.operationIds && filter.operationIds.length > 0) {
      qb.andWhere('v.operation_id IN (:...operationIds)', {
        operationIds: filter.operationIds,
      });
    }

    // Status filter
    if (filter?.statuses && filter.statuses.length > 0) {
      qb.andWhere('v.status IN (:...statuses)', {
        statuses: filter.statuses,
      });
    }

    // Type filter
    if (filter?.types && filter.types.length > 0) {
      qb.andWhere('v.type IN (:...types)', {
        types: filter.types,
      });
    }

    // Single vehicle filter (for focus)
    if (filter?.vehicleId) {
      qb.andWhere('v.id = :vehicleId', { vehicleId: filter.vehicleId });
    }

    // Only active vehicles by default unless status filter specifies otherwise
    if (!filter?.statuses) {
      qb.andWhere('v.status != :inactiveStatus', {
        inactiveStatus: VehicleStatus.INACTIVE,
      });
    }

    const vehicles = await qb.getRawAndEntities();

    return vehicles.entities.map((vehicle, index) => {
      const raw = vehicles.raw[index];
      return {
        id: vehicle.id,
        operationId: vehicle.operationId,
        plate: vehicle.plate,
        model: vehicle.model,
        type: vehicle.type,
        status: vehicle.status,
        currentDeviceId: vehicle.currentDeviceId,
        position: raw.latitude && raw.longitude
          ? {
              latitude: parseFloat(raw.latitude),
              longitude: parseFloat(raw.longitude),
              speed: raw.speed ? parseFloat(raw.speed) : null,
              direction: raw.direction ? parseFloat(raw.direction) : null,
              recordedAt: raw.recorded_at ? new Date(raw.recorded_at) : null,
            }
          : null,
      };
    });
  }

  /**
   * Query: Get detailed vehicle information
   * - Complete vehicle data
   * - Current telemetry
   * - Operation details
   *
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => VehicleDetails, { name: 'vehicleDetails', nullable: true })
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER)
  async getVehicleDetails(
    @Args('id', { type: () => ID }) id: number,
    @CurrentUser() caller?: CallerInfo,
  ): Promise<VehicleDetails | null> {
    // Build base query
    const qb = this.vehicleRepo.createQueryBuilder('v');
    qb.innerJoinAndSelect('v.operation', 'op');
    qb.leftJoinAndSelect('v.currentDevice', 'device');
    qb.where('v.id = :id', { id });

    // Tenant filter
    if (caller && caller.role !== UserRole.SUPER_ADMIN) {
      qb.andWhere('op.tenant_id = :tenantId', { tenantId: caller.tenantId });
    }

    const vehicle = await qb.getOne();
    if (!vehicle) return null;

    // Get latest telemetry
    let currentPosition = null;
    if (vehicle.currentDeviceId) {
      const latestTelemetry = await this.telemetryRepo.findOne({
        where: { deviceId: vehicle.currentDeviceId },
        order: { recordedAt: 'DESC' },
      });

      if (latestTelemetry) {
        currentPosition = {
          latitude: latestTelemetry.latitude,
          longitude: latestTelemetry.longitude,
          speed: latestTelemetry.speed,
          direction: latestTelemetry.direction,
          recordedAt: latestTelemetry.recordedAt,
        };
      }
    }

    return {
      id: vehicle.id,
      operationId: vehicle.operationId,
      plate: vehicle.plate,
      model: vehicle.model,
      year: vehicle.year,
      color: vehicle.color,
      chassis: vehicle.chassis,
      type: vehicle.type,
      status: vehicle.status,
      currentDeviceId: vehicle.currentDeviceId,
      createdAt: vehicle.createdAt,
      updatedAt: vehicle.updatedAt,
      currentPosition,
      operationName: vehicle.operation?.name || null,
    };
  }

  /**
   * Subscription: Vehicle clicked event
   * - Published when a user clicks on a vehicle marker
   * - Can be used for audit logging or real-time collaboration
   *
   * Note: Client must provide valid JWT in connection params
   */
  @Subscription(() => VehicleClickEvent, {
    name: 'vehicleClicked',
    filter: (payload: { vehicleClicked: VehicleClickEvent & { tenantId: number } }, variables: { vehicleId?: string }, context: { req?: { user?: CallerInfo } }) => {
      const user = context.req?.user;
      if (!user) return false;

      // Super admin receives all events
      if (user.role === UserRole.SUPER_ADMIN) return true;

      // Filter by tenant
      if (payload.vehicleClicked.tenantId !== user.tenantId) return false;

      // Filter by specific vehicle if provided
      if (variables.vehicleId) {
        return payload.vehicleClicked.vehicleId === Number(variables.vehicleId);
      }

      return true;
    },
  })
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER)
  async subscribeToVehicleClicks(
    @Args('vehicleId', { type: () => ID, nullable: true }) vehicleId?: number,
  ): Promise<AsyncIterator<VehicleClickEvent>> {
    return this.redisPubSubService.subscribe<VehicleClickEvent>('vehicleClicked');
  }

  /**
   * Publish vehicle click event
   * Called by the REST API when a vehicle is clicked
   */
  async publishVehicleClick(
    vehicleId: number,
    tenantId: number,
    clickedBy?: string,
  ): Promise<void> {
    const payload = {
      vehicleClicked: {
        vehicleId,
        tenantId,
        clickedAt: new Date(),
        clickedBy,
      },
    };
    await this.redisPubSubService.publish('vehicleClicked', payload);
  }

  /**
   * Field Resolver: operation name for vehicle on map
   */
  @ResolveField(() => String, { nullable: true })
  async operationName(@Parent() vehicle: VehicleOnMap): Promise<string | null> {
    const operation = await this.operationRepo.findOne({
      where: { id: vehicle.operationId },
    });
    return operation?.name || null;
  }

  /**
   * Query: Get the current position of a specific vehicle
   * - Returns the latest telemetry data for the vehicle
   * - Requires vehicle ID
   *
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => VehiclePosition, { name: 'vehiclePosition', nullable: true })
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER)
  async getVehiclePosition(
    @Args('vehicleId', { type: () => ID }) vehicleId: number,
    @CurrentUser() caller?: CallerInfo,
  ): Promise<VehiclePosition | null> {
    // Build base query
    const qb = this.vehicleRepo.createQueryBuilder('v');
    qb.innerJoin('v.operation', 'op');
    qb.where('v.id = :vehicleId', { vehicleId });

    // Tenant filter
    if (caller && caller.role !== UserRole.SUPER_ADMIN) {
      qb.andWhere('op.tenant_id = :tenantId', { tenantId: caller.tenantId });
    }

    const vehicle = await qb.getOne();
    if (!vehicle || !vehicle.currentDeviceId) return null;

    // Get latest telemetry
    const latestTelemetry = await this.telemetryRepo.findOne({
      where: { deviceId: vehicle.currentDeviceId },
      order: { recordedAt: 'DESC' },
    });

    if (!latestTelemetry) return null;

    return {
      vehicleId: vehicle.id,
      deviceId: vehicle.currentDeviceId,
      latitude: latestTelemetry.latitude,
      longitude: latestTelemetry.longitude,
      speed: latestTelemetry.speed,
      direction: latestTelemetry.direction,
      recordedAt: latestTelemetry.recordedAt,
    };
  }

  /**
   * Subscription: Real-time vehicle position updates
   * - Published when new telemetry is received for any vehicle
   * - Filter by operation ID to receive updates for specific operation
   * - Uses Redis PubSub for scalability
   *
   * Note: Client must provide valid JWT in connection params
   */
  @Subscription(() => VehiclePosition, {
    name: 'vehiclePositionUpdated',
    filter: (payload: { vehiclePositionUpdated: VehiclePosition & { tenantId: number; operationId: number } }, variables: { operationId?: string }, context: { req?: { user?: CallerInfo } }) => {
      const user = context.req?.user;
      if (!user) return false;

      // Super admin receives all events
      if (user.role === UserRole.SUPER_ADMIN) return true;

      // Filter by tenant
      if (payload.vehiclePositionUpdated.tenantId !== user.tenantId) return false;

      // Filter by operation ID if provided
      if (variables.operationId) {
        return payload.vehiclePositionUpdated.operationId === Number(variables.operationId);
      }

      return true;
    },
  })
  @Roles(UserRole.OWNER, UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER)
  async subscribeToVehiclePositionUpdates(
    @Args('operationId', { type: () => ID, nullable: true }) operationId?: number,
  ): Promise<AsyncIterator<VehiclePosition>> {
    return this.redisPubSubService.subscribe<VehiclePosition>('vehiclePositionUpdated');
  }

  /**
   * Publish vehicle position update
   * Called when new telemetry is received
   */
  async publishVehiclePositionUpdate(
    vehicleId: number,
    deviceId: number,
    tenantId: number,
    operationId: number,
    position: {
      latitude: number | null;
      longitude: number | null;
      speed: number | null;
      direction: number | null;
      recordedAt: Date | null;
    },
  ): Promise<void> {
    const payload = {
      vehiclePositionUpdated: {
        vehicleId,
        deviceId,
        tenantId,
        operationId,
        ...position,
      },
    };
    await this.redisPubSubService.publish('vehiclePositionUpdated', payload);
  }
}
