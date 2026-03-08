import { InputType, Field, Int, registerEnumType } from '@nestjs/graphql';
import { WebhookStatus } from '../../entities/webhook.entity';

registerEnumType(WebhookStatus, {
  name: 'WebhookStatus',
  description: 'Webhook configuration status',
});

@InputType()
export class CreateWebhookInput {
  @Field(() => Int)
  operationId!: number;

  @Field(() => String)
  url!: string;

  @Field(() => [String], { nullable: true })
  events?: string[];

  @Field(() => Int, { nullable: true })
  retryCount?: number;

  @Field(() => WebhookStatus, { nullable: true })
  status?: WebhookStatus;
}

@InputType()
export class UpdateWebhookInput {
  @Field(() => String, { nullable: true })
  url?: string;

  @Field(() => [String], { nullable: true })
  events?: string[];

  @Field(() => Int, { nullable: true })
  retryCount?: number;

  @Field(() => WebhookStatus, { nullable: true })
  status?: WebhookStatus;
}
