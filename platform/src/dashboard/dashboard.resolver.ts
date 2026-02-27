import { Resolver, Query, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { FleetOverview } from './types/fleet-overview.types';
import { DashboardService } from './dashboard.service';
import { OperationsService } from '../operations/operations.service';
import { ReadPermissionGuard } from '../operations/guards/permission.guard';

/**
 * Dashboard GraphQL Resolver
 *
 * Queries:
 * - fleetOverview(operationId: ID!): FleetOverview!
 */
@Resolver()
export class DashboardResolver {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly operationsService: OperationsService,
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
}
