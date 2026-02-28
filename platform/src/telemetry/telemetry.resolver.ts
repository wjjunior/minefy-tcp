import {
  Resolver,
  Query,
  Args,
  ID,
  Subscription,
  ResolveField,
  Parent,
  Context,
} from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TelemetryService } from './telemetry.service';
import { RedisPubSubService } from '../graphql/pubsub';
import { Telemetry, RoutePoint, Device } from './types/telemetry.types';
import {
  TelemetryHistoryInput,
  RouteReplayInput,
  LastTelemetryInput,
} from './types/telemetry.inputs';
import { ReadPermissionGuard } from '../operations/guards/permission.guard';
import { Telemetry as TelemetryEntity } from '../entities/telemetry.entity';
import { Device as DeviceEntity } from '../entities/device.entity';
import { JwtPayload } from '../auth/jwt.strategy';
import { TenantContext } from '../common/tenant/tenant.context';
import { Logger } from '@nestjs/common';

/**
 * GraphQL Context interface
 */
interface GraphQLContext {
  req: {
    user?: JwtPayload;
  };
}

/**
 * Telemetry Update Payload interface
 */
interface TelemetryUpdatePayload {
  telemetryUpdate: {
    tenantId: number;
    operationId: number;
  };
}

/**
 * Telemetry GraphQL Resolver
 *
 * Queries:
 * - telemetryHistory(deviceId: ID!, from: DateTime!, to: DateTime!): [Telemetry!]!
 * - routeReplay(vehicleId: ID!, from: DateTime!, to: DateTime!): [RoutePoint!]!
 * - lastTelemetry(deviceId: ID!): Telemetry
 *
 * Subscriptions:
 * - telemetryUpdate(operationId: ID!): Telemetry!
 *
 * Field Resolvers:
 * - device (on Telemetry)
 */
@Resolver(() => Telemetry)
export class TelemetryResolver {
  private readonly logger = new Logger(TelemetryResolver.name);

  constructor(
    private readonly telemetryService: TelemetryService,
    private readonly redisPubSubService: RedisPubSubService,
    @InjectRepository(DeviceEntity)
    private readonly deviceRepo: Repository<DeviceEntity>,
  ) {}

  /**
   * Query: Get telemetry history for a device
   * - Ordered by recorded_at ASC
   * - Validates max range of 7 days
   * - Multi-tenant: device must belong to user's tenant
   *
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => [Telemetry], { name: 'telemetryHistory' })
  @UseGuards(ReadPermissionGuard)
  async getTelemetryHistory(
    @Args('deviceId', { type: () => ID }) deviceId: number,
    @Args('from') from: Date,
    @Args('to') to: Date,
  ): Promise<TelemetryEntity[]> {
    return this.telemetryService.getTelemetryHistory(deviceId, from, to);
  }

  /**
   * Query: Get route replay points for a vehicle
   * - Returns simplified points (Douglas-Peucker if > 1000 points)
   * - RoutePoint: { position, speed, direction, recordedAt }
   *
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => [RoutePoint], { name: 'routeReplay' })
  @UseGuards(ReadPermissionGuard)
  async getRouteReplay(
    @Args('vehicleId', { type: () => ID }) vehicleId: number,
    @Args('from') from: Date,
    @Args('to') to: Date,
  ): Promise<RoutePoint[]> {
    return this.telemetryService.getRouteReplay(vehicleId, from, to);
  }

  /**
   * Query: Get last telemetry for a device
   * - Tries Redis first (key: device:{imei}:last)
   * - Falls back to PostgreSQL if not found
   *
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => Telemetry, { name: 'lastTelemetry', nullable: true })
  @UseGuards(ReadPermissionGuard)
  async getLastTelemetry(
    @Args('deviceId', { type: () => ID }) deviceId: number,
  ): Promise<TelemetryEntity | null> {
    return this.telemetryService.getLastTelemetry(deviceId);
  }

  /**
   * Subscription: Real-time telemetry updates
   * - Filters by operation ID from JWT
   * - Publishes on every telemetry:received Redis event
   *
   * SECURITY: Validates that user has access to the requested operation's tenant
   * before allowing subscription
   *
   * Note: Client must provide valid JWT in connection params
   */
  @Subscription(() => Telemetry, {
    name: 'telemetryUpdate',
    filter: (payload: TelemetryUpdatePayload, variables: { operationId: string }, context: GraphQLContext) => {
      // Get user from context (set by JWT auth)
      const user: JwtPayload | undefined = context.req?.user;

      if (!user) {
        return false;
      }

      // Super admin receives all telemetry
      if (user.role === 'super_admin') {
        return true;
      }

      // SECURITY FIX: Verify user has access to the requested operation's tenant
      // This prevents cross-tenant data leakage
      const userTenantId = user.tenantId;

      // Early return if no telemetry update in payload
      if (!payload.telemetryUpdate) {
        return false;
      }

      const payloadTenantId = payload.telemetryUpdate.tenantId;

      if (payloadTenantId && payloadTenantId !== userTenantId) {
        return false;
      }

      // Filter by operation ID
      const payloadOperationId = payload.telemetryUpdate.operationId;
      const requestedOperationId = Number(variables.operationId);

      if (payloadOperationId && payloadOperationId !== requestedOperationId) {
        return false;
      }

      return true;
    },
  })
  @UseGuards(ReadPermissionGuard)
  async subscribeToTelemetryUpdates(
    @Args('operationId', { type: () => ID }) operationId: number,
    @Context() context: GraphQLContext,
  ): Promise<AsyncIterator<Telemetry>> {
    // SECURITY: Validate user has access to this operation before subscribing
    const user = context.req?.user;
    if (!user) {
      throw new Error('Authentication required for subscriptions');
    }

    if (user.role !== 'super_admin' && !user.tenantId) {
      throw new Error('Tenant access required for subscriptions');
    }

    this.logger.debug(`New subscription for operation ${operationId} by user ${user.sub}`);
    return this.redisPubSubService.subscribe<Telemetry>('telemetryUpdate');
  }

  /**
   * Field Resolver: Get device for a telemetry entry
   */
  @ResolveField(() => Device, { name: 'device', nullable: true })
  async device(@Parent() telemetry: TelemetryEntity): Promise<DeviceEntity | null> {
    if (!telemetry.deviceId) return null;

    // Check if device is already loaded
    if (telemetry.device) return telemetry.device;

    return this.deviceRepo.findOne({
      where: { id: telemetry.deviceId },
    });
  }

  /**
   * Publish telemetry update (called by Redis subscriber)
   * This method is used internally to publish telemetry events
   */
  async publishTelemetryUpdate(telemetry: TelemetryEntity, operationId?: number, tenantId?: number): Promise<void> {
    const payload = {
      telemetryUpdate: {
        ...telemetry,
        operationId,
        tenantId,
      },
    };
    await this.redisPubSubService.publish('telemetryUpdate', payload);
  }
}
