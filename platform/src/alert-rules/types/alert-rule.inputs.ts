import { InputType, Field, ID, Int } from '@nestjs/graphql';
import { IsOptional, IsEnum, IsInt, IsNotEmpty, Min, Max } from 'class-validator';
import { AlertRuleType, AlertVehicleScope, AlertRuleStatus } from '../../entities/alert-rule.entity';
import { JSONScalar } from './alert-rule.types';

/**
 * Input for creating an alert rule
 */
@InputType()
export class CreateAlertRuleInput {
  @Field(() => ID)
  @IsNotEmpty()
  operationId!: number;

  @Field(() => AlertRuleType)
  type!: AlertRuleType;

  @Field(() => JSONScalar)
  params!: Record<string, unknown>;

  @Field(() => AlertVehicleScope, { defaultValue: AlertVehicleScope.ALL })
  vehicleScope!: AlertVehicleScope;

  @Field(() => [Int], { nullable: true })
  vehicleIds?: number[];

  @Field(() => [String])
  channels!: string[];

  @Field(() => JSONScalar, { nullable: true })
  activeHours?: Record<string, unknown>;

  @Field(() => Int, { defaultValue: 15 })
  cooldownMin!: number;

  @Field(() => AlertRuleStatus, { defaultValue: AlertRuleStatus.ACTIVE })
  status!: AlertRuleStatus;
}

/**
 * Input for updating an alert rule
 */
@InputType()
export class UpdateAlertRuleInput {
  @Field(() => AlertRuleType, { nullable: true })
  type?: AlertRuleType;

  @Field(() => JSONScalar, { nullable: true })
  params?: Record<string, unknown>;

  @Field(() => AlertVehicleScope, { nullable: true })
  vehicleScope?: AlertVehicleScope;

  @Field(() => [Int], { nullable: true })
  vehicleIds?: number[];

  @Field(() => [String], { nullable: true })
  channels?: string[];

  @Field(() => JSONScalar, { nullable: true })
  activeHours?: Record<string, unknown>;

  @Field(() => Int, { nullable: true })
  cooldownMin?: number;

  @Field(() => AlertRuleStatus, { nullable: true })
  status?: AlertRuleStatus;
}

/**
 * Filter for querying alert rules
 */
@InputType()
export class AlertRuleFilter {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  operationId?: number;

  @Field(() => AlertRuleType, { nullable: true })
  @IsEnum(AlertRuleType)
  @IsOptional()
  type?: AlertRuleType;

  @Field(() => AlertRuleStatus, { nullable: true })
  @IsEnum(AlertRuleStatus)
  @IsOptional()
  status?: AlertRuleStatus;
}

/**
 * Pagination input for alert rules
 */
@InputType()
export class AlertRulePaginationInput {
  @Field(() => Int, { nullable: true, defaultValue: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number;

  @Field(() => Int, { nullable: true, defaultValue: 20 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
