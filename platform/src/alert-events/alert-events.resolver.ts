import { Resolver, Query, Mutation, Args, ID, Subscription, Context } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { AlertEventsService } from './alert-events.service';
import { AlertNotificationService, alertPubSub } from './alert-notification.service';
import { AlertEvent, AlertEventPagination } from './types/alert-event.types';
import {
  AlertEventFilter,
  AlertEventPaginationInput,
  AcknowledgeAlertEventInput,
  ResolveAlertEventInput,
  BulkAcknowledgeAlertEventsInput,
} from './types/alert-event.types';
import { AlertEventPermissionGuard, AlertEventReadPermissionGuard, RequirePermissions } from './guards/permission.guard';
import { Permission } from '../common/rbac/permissions';
import { AlertEvent as AlertEventEntity, AlertEventStatus } from '../entities/alert-event.entity';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtPayload } from '../auth/jwt.strategy';

interface SubscriptionContext {
  user?: JwtPayload;
}

/**
 * AlertEvents GraphQL Resolver
 *
 * Queries:
 * - alertEvents(filter, pagination): AlertEventPagination!
 * - alertEvent(id: ID!): AlertEvent
 * - alertEventsByVehicle(vehicleId: ID!): [AlertEvent!]!
 * - alertEventsByRule(alertRuleId: ID!): [AlertEvent!]!
 *
 * Mutations:
 * - acknowledgeAlertEvent(id: ID!, note: String): AlertEvent!
 * - resolveAlertEvent(id: ID!, note: String): AlertEvent!
 * - bulkAcknowledgeAlertEvents(ids: [ID!]!, note: String): [AlertEvent!]!
 *
 * Subscriptions:
 * - alertEventCreated(operationId: ID!): AlertEvent!
 * - alertEventUpdated(operationId: ID!): AlertEvent!
 */
@Resolver(() => AlertEvent)
export class AlertEventsResolver {
  constructor(
    private readonly alertEventsService: AlertEventsService,
    private readonly alertNotificationService: AlertNotificationService,
  ) {}

  /**
   * Query: Get alert events with filter and pagination
   */
  @Query(() => AlertEventPagination, { name: 'alertEvents' })
  @UseGuards(AlertEventReadPermissionGuard)
  async getAlertEvents(
    @Args('filter', { nullable: true }) filter?: AlertEventFilter,
    @Args('pagination', { nullable: true }) pagination?: AlertEventPaginationInput,
  ) {
    return this.alertEventsService.findAll(
      filter ? {
        operationId: filter.operationId ? Number(filter.operationId) : undefined,
        vehicleId: filter.vehicleId ? Number(filter.vehicleId) : undefined,
        alertRuleId: filter.alertRuleId ? Number(filter.alertRuleId) : undefined,
        status: filter.status,
        fromDate: filter.fromDate,
        toDate: filter.toDate,
      } : undefined,
      pagination ? {
        page: pagination.page,
        limit: pagination.limit,
      } : undefined,
    );
  }

  /**
   * Query: Get a single alert event by ID
   */
  @Query(() => AlertEvent, { name: 'alertEvent', nullable: true })
  @UseGuards(AlertEventReadPermissionGuard)
  async getAlertEvent(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<AlertEventEntity> {
    return this.alertEventsService.findOne(id);
  }

  /**
   * Query: Get alert events by vehicle ID
   */
  @Query(() => AlertEventPagination, { name: 'alertEventsByVehicle' })
  @UseGuards(AlertEventReadPermissionGuard)
  async getAlertEventsByVehicle(
    @Args('vehicleId', { type: () => ID }) vehicleId: number,
    @Args('pagination', { nullable: true }) pagination?: AlertEventPaginationInput,
  ) {
    return this.alertEventsService.findByVehicle(
      Number(vehicleId),
      pagination ? {
        page: pagination.page,
        limit: pagination.limit,
      } : undefined,
    );
  }

  /**
   * Query: Get alert events by alert rule ID
   */
  @Query(() => AlertEventPagination, { name: 'alertEventsByRule' })
  @UseGuards(AlertEventReadPermissionGuard)
  async getAlertEventsByRule(
    @Args('alertRuleId', { type: () => ID }) alertRuleId: number,
    @Args('pagination', { nullable: true }) pagination?: AlertEventPaginationInput,
  ) {
    return this.alertEventsService.findByAlertRule(
      Number(alertRuleId),
      pagination ? {
        page: pagination.page,
        limit: pagination.limit,
      } : undefined,
    );
  }

  /**
   * Mutation: Acknowledge an alert event
   */
  @Mutation(() => AlertEvent, { name: 'acknowledgeAlertEvent' })
  @UseGuards(AlertEventPermissionGuard)
  @RequirePermissions(Permission.ALERT_EVENT_ACKNOWLEDGE)
  async acknowledgeAlertEvent(
    @Args('input') input: AcknowledgeAlertEventInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<AlertEventEntity> {
    const result = await this.alertEventsService.acknowledge({
      id: input.id,
      userId: user.sub,
      note: input.note,
    });

    // Publish subscription event
    await alertPubSub.publish('alertEventUpdated', { alertEventUpdated: result });

    return result;
  }

  /**
   * Mutation: Resolve an alert event
   */
  @Mutation(() => AlertEvent, { name: 'resolveAlertEvent' })
  @UseGuards(AlertEventPermissionGuard)
  @RequirePermissions(Permission.ALERT_EVENT_RESOLVE)
  async resolveAlertEvent(
    @Args('input') input: ResolveAlertEventInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<AlertEventEntity> {
    const result = await this.alertEventsService.resolve({
      id: input.id,
      userId: user.sub,
      note: input.note,
    });

    // Publish subscription event
    await alertPubSub.publish('alertEventUpdated', { alertEventUpdated: result });

    return result;
  }

  /**
   * Mutation: Bulk acknowledge alert events
   */
  @Mutation(() => [AlertEvent], { name: 'bulkAcknowledgeAlertEvents' })
  @UseGuards(AlertEventPermissionGuard)
  @RequirePermissions(Permission.ALERT_EVENT_ACKNOWLEDGE)
  async bulkAcknowledgeAlertEvents(
    @Args('input') input: BulkAcknowledgeAlertEventsInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<AlertEventEntity[]> {
    const results = await this.alertEventsService.bulkAcknowledge({
      ids: input.ids,
      userId: user.sub,
      note: input.note,
    });

    // Publish subscription events for each updated event
    for (const result of results) {
      await alertPubSub.publish('alertEventUpdated', { alertEventUpdated: result });
    }

    return results;
  }

  /**
   * Subscription: Alert event created
   */
  @Subscription(() => AlertEvent, {
    name: 'alertEventCreated',
    filter: (payload, variables) => {
      // Filter by operationId if provided
      if (variables.operationId) {
        return payload.alertEventCreated.alertRule?.operationId === Number(variables.operationId);
      }
      return true;
    },
  })
  alertEventCreated() {
    return alertPubSub.asyncIterableIterator('alertEventCreated');
  }

  /**
   * Subscription: Alert event updated
   */
  @Subscription(() => AlertEvent, {
    name: 'alertEventUpdated',
    filter: (payload, variables) => {
      // Filter by operationId if provided
      if (variables.operationId) {
        return payload.alertEventUpdated.alertRule?.operationId === Number(variables.operationId);
      }
      return true;
    },
  })
  alertEventUpdated() {
    return alertPubSub.asyncIterableIterator('alertEventUpdated');
  }
}
