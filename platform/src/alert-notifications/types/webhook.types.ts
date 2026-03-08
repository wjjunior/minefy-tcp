import { ObjectType, Field, ID, Int, registerEnumType } from '@nestjs/graphql';
import { WebhookStatus } from '../../entities/webhook.entity';
import { WebhookDeliveryStatus } from '../../entities/webhook-delivery.entity';

// Register enums for GraphQL
registerEnumType(WebhookStatus, {
  name: 'WebhookStatus',
  description: 'Status do webhook (active, inactive)',
});

registerEnumType(WebhookDeliveryStatus, {
  name: 'WebhookDeliveryStatus',
  description: 'Status da entrega do webhook',
});

@ObjectType('WebhookType')
export class WebhookGQL {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  operationId!: number;

  @Field(() => String)
  url!: string;

  @Field(() => String)
  secretKey!: string;

  @Field(() => [String], { nullable: true })
  events!: string[] | null;

  @Field(() => WebhookStatus)
  status!: WebhookStatus;

  @Field(() => Int)
  retryCount!: number;

  @Field(() => Date, { nullable: true })
  lastUsedAt!: Date | null;

  @Field(() => Int)
  failureCount!: number;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}

@ObjectType('WebhookDeliveryType')
export class WebhookDeliveryGQL {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  webhookId!: number;

  @Field(() => String)
  eventType!: string;

  @Field(() => String)
  payload!: string;

  @Field(() => WebhookDeliveryStatus)
  status!: WebhookDeliveryStatus;

  @Field(() => Int, { nullable: true })
  responseStatus!: number | null;

  @Field(() => String, { nullable: true })
  responseBody!: string | null;

  @Field(() => String, { nullable: true })
  errorMessage!: string | null;

  @Field(() => Int)
  attemptCount!: number;

  @Field(() => Date, { nullable: true })
  nextRetryAt!: Date | null;

  @Field(() => String)
  signature!: string;

  @Field(() => Date)
  createdAt!: Date;
}
