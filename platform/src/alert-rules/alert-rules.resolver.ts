import { Resolver, Query, Mutation, Args, ID } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { AlertRulesService } from './alert-rules.service';
import { AlertRule, AlertRulePagination } from './types/alert-rule.types';
import {
  CreateAlertRuleInput,
  UpdateAlertRuleInput,
  AlertRuleFilter,
  AlertRulePaginationInput,
} from './types/alert-rule.inputs';
import { PermissionGuard, ReadPermissionGuard, RequirePermissions } from './guards/permission.guard';
import { Permission } from '../common/rbac/permissions';
import { AlertRule as AlertRuleEntity } from '../entities/alert-rule.entity';

/**
 * AlertRules GraphQL Resolver
 *
 * Queries:
 * - alertRules(filter, pagination): AlertRulePagination!
 * - alertRule(id: ID!): AlertRule
 *
 * Mutations:
 * - createAlertRule(input: CreateAlertRuleInput!): AlertRule!
 * - updateAlertRule(id: ID!, input: UpdateAlertRuleInput!): AlertRule!
 * - deleteAlertRule(id: ID!): Boolean! (soft delete)
 * - toggleAlertRule(id: ID!, active: Boolean!): AlertRule!
 */
@Resolver(() => AlertRule)
export class AlertRulesResolver {
  constructor(private readonly alertRulesService: AlertRulesService) {}

  /**
   * Query: Get alert rules with filter and pagination
   */
  @Query(() => AlertRulePagination, { name: 'alertRules' })
  @UseGuards(ReadPermissionGuard)
  async getAlertRules(
    @Args('filter', { nullable: true }) filter?: AlertRuleFilter,
    @Args('pagination', { nullable: true }) pagination?: AlertRulePaginationInput,
  ) {
    return this.alertRulesService.findAll(
      filter ? {
        operationId: filter.operationId ? Number(filter.operationId) : undefined,
        type: filter.type,
        status: filter.status,
      } : undefined,
      pagination ? {
        page: pagination.page,
        limit: pagination.limit,
      } : undefined,
    );
  }

  /**
   * Query: Get a single alert rule by ID
   */
  @Query(() => AlertRule, { name: 'alertRule', nullable: true })
  @UseGuards(ReadPermissionGuard)
  async getAlertRule(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<AlertRuleEntity> {
    return this.alertRulesService.findOne(Number(id));
  }

  /**
   * Mutation: Create a new alert rule
   */
  @Mutation(() => AlertRule, { name: 'createAlertRule' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.ALERT_RULE_CREATE)
  async createAlertRule(
    @Args('input') input: CreateAlertRuleInput,
  ): Promise<AlertRuleEntity> {
    return this.alertRulesService.create({
      operationId: Number(input.operationId),
      type: input.type,
      params: input.params,
      vehicleScope: input.vehicleScope,
      vehicleIds: input.vehicleIds?.map((id) => Number(id)),
      channels: input.channels,
      activeHours: input.activeHours,
      cooldownMin: input.cooldownMin,
      status: input.status,
    });
  }

  /**
   * Mutation: Update an existing alert rule
   */
  @Mutation(() => AlertRule, { name: 'updateAlertRule' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.ALERT_RULE_UPDATE)
  async updateAlertRule(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: UpdateAlertRuleInput,
  ): Promise<AlertRuleEntity> {
    const updateData: Record<string, unknown> = {};

    if (input.type !== undefined) updateData.type = input.type;
    if (input.params !== undefined) updateData.params = input.params;
    if (input.vehicleScope !== undefined) updateData.vehicleScope = input.vehicleScope;
    if (input.vehicleIds !== undefined) updateData.vehicleIds = input.vehicleIds.map((id) => Number(id));
    if (input.channels !== undefined) updateData.channels = input.channels;
    if (input.activeHours !== undefined) updateData.activeHours = input.activeHours;
    if (input.cooldownMin !== undefined) updateData.cooldownMin = input.cooldownMin;
    if (input.status !== undefined) updateData.status = input.status;

    return this.alertRulesService.update(Number(id), updateData as any);
  }

  /**
   * Mutation: Soft delete an alert rule (sets status to INACTIVE)
   */
  @Mutation(() => Boolean, { name: 'deleteAlertRule' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.ALERT_RULE_UPDATE)
  async deleteAlertRule(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<boolean> {
    return this.alertRulesService.remove(Number(id));
  }

  /**
   * Mutation: Toggle alert rule active/inactive
   */
  @Mutation(() => AlertRule, { name: 'toggleAlertRule' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.ALERT_RULE_UPDATE)
  async toggleAlertRule(
    @Args('id', { type: () => ID }) id: number,
    @Args('active') active: boolean,
  ): Promise<AlertRuleEntity> {
    return this.alertRulesService.toggle(Number(id), active);
  }
}
