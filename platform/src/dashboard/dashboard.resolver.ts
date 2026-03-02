import { Resolver, Query, Args, ID, Subscription, Context } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { FleetOverview } from './types/fleet-overview.types';
import { DashboardService } from './dashboard.service';
import { OperationsService } from '../operations/operations.service';
import { ReadPermissionGuard } from '../operations/guards/permission.guard';
import {
  DashboardStats,
  DashboardStatsUpdatedPayload,
  DashboardFilterInput,
} from './types/dashboard-stats.types';
import { RedisPubSubService } from '../graphql/pubsub/redis-pubsub.service';

/**
 * Dashboard GraphQL Resolver
 *
 * Queries:
 * - fleetOverview(operationId: ID!): FleetOverview!
 * - dashboardStats(filter: DashboardFilterInput): DashboardStats!
 *
 * Subscriptions:
 * - dashboardStatsUpdated(operationId: ID!): DashboardStatsUpdatedPayload!
 */
@Resolver()
export class DashboardResolver {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly operationsService: OperationsService,
    private readonly redisPubSub: RedisPubSubService,
  ) {}

  /**
   * Query: Get fleet overview KPIs for an operation
   * Validates tenant ownership via OperationsService.findOne
   * Accessible by: viewer, operator, admin, owner
   */
  @Query(() => FleetOverview, { name: 'fleetOverview' })
  @UseGuards(ReadPermissionGuard)
  async getFleetOverview(
    @Args('operationId', { type: () => ID }) operationId: number,
  ): Promise<FleetOverview> {
    // Validates operation exists and tenant has access
    await this.operationsService.findOne(operationId);

    return this.dashboardService.getFleetOverview(operationId);
  }

  /**
   * MNY-148: Query para estatísticas do dashboard com filtros
   * Filtros: dataInicio, dataFim, operationIds
   */
  @Query(() => DashboardStats, { name: 'dashboardStats' })
  @UseGuards(ReadPermissionGuard)
  async getDashboardStats(
    @Args('filter', { type: () => DashboardFilterInput, nullable: true })
    filter?: DashboardFilterInput,
  ): Promise<DashboardStats> {
    // Se operationIds estiver definido, validar acesso à primeira operação
    if (filter?.operationIds && filter.operationIds.length > 0) {
      await this.operationsService.findOne(filter.operationIds[0]);
    }

    return this.dashboardService.getDashboardStats(filter);
  }

  /**
   * MNY-149: Subscription para atualizações em tempo real do dashboard
   * Usa Redis PubSub para broadcast entre instâncias
   */
  @Subscription(() => DashboardStatsUpdatedPayload, {
    name: 'dashboardStatsUpdated',
    filter: (payload: { dashboardStatsUpdated: DashboardStatsUpdatedPayload }, variables: { operationId: string }) => {
      // Filtrar apenas updates para a operação solicitada
      return payload.dashboardStatsUpdated.operationId === parseInt(variables.operationId, 10);
    },
  })
  async subscribeToDashboardStats(
    @Args('operationId', { type: () => ID }) operationId: number,
  ): Promise<AsyncIterator<DashboardStatsUpdatedPayload>> {
    const channel = `dashboard:stats:updated:${operationId}`;
    return this.redisPubSub.getPubSub().asyncIterableIterator(channel);
  }
}
