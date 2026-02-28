import { ObjectType, Field, ID, Int, registerEnumType, InputType } from '@nestjs/graphql';
import { AlertEventStatus } from '../../entities/alert-event.entity';
import { JSONScalar } from '../../alert-rules/types/alert-rule.types';

// Register enum for GraphQL
registerEnumType(AlertEventStatus, {
  name: 'AlertEventStatus',
  description: 'Status do evento de alerta',
});

/**
 * AlertEvent GraphQL Type
 */
@ObjectType()
export class AlertEvent {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  alertRuleId!: number;

  @Field(() => ID)
  vehicleId!: number;

  @Field(() => ID)
  deviceId!: number;

  @Field(() => JSONScalar)
  position!: object;

  @Field(() => Date)
  triggeredAt!: Date;

  @Field(() => String)
  triggerValue!: string;

  @Field(() => AlertEventStatus)
  status!: AlertEventStatus;

  @Field(() => ID, { nullable: true })
  resolvedBy?: number | null;

  @Field(() => Date, { nullable: true })
  resolvedAt?: Date | null;

  @Field(() => String, { nullable: true })
  notes?: string | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}

/**
 * AlertEvent pagination type
 */
@ObjectType()
export class AlertEventPagination {
  @Field(() => [AlertEvent])
  items!: AlertEvent[];

  @Field(() => Int)
  total!: number;

  @Field(() => Int)
  page!: number;

  @Field(() => Int)
  limit!: number;

  @Field(() => Boolean)
  hasMore!: boolean;
}

/**
 * Filter for querying alert events
 */
@InputType()
export class AlertEventFilter {
  @Field(() => ID, { nullable: true })
  operationId?: number;

  @Field(() => ID, { nullable: true })
  vehicleId?: number;

  @Field(() => ID, { nullable: true })
  alertRuleId?: number;

  @Field(() => AlertEventStatus, { nullable: true })
  status?: AlertEventStatus;

  @Field(() => Date, { nullable: true })
  fromDate?: Date;

  @Field(() => Date, { nullable: true })
  toDate?: Date;
}

/**
 * Pagination input for alert events
 */
@InputType()
export class AlertEventPaginationInput {
  @Field(() => Int, { nullable: true, defaultValue: 1 })
  page?: number;

  @Field(() => Int, { nullable: true, defaultValue: 50 })
  limit?: number;
}

/**
 * Input for acknowledging an alert event
 */
@InputType()
export class AcknowledgeAlertEventInput {
  @Field(() => ID)
  id!: string;

  @Field(() => String, { nullable: true })
  note?: string;
}

/**
 * Input for resolving an alert event
 */
@InputType()
export class ResolveAlertEventInput {
  @Field(() => ID)
  id!: string;

  @Field(() => String, { nullable: true })
  note?: string;
}

/**
 * Input for bulk acknowledging alert events
 */
@InputType()
export class BulkAcknowledgeAlertEventsInput {
  @Field(() => [ID])
  ids!: string[];

  @Field(() => String, { nullable: true })
  note?: string;
}
