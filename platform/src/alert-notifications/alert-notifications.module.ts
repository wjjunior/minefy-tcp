import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { BullModule } from '@nestjs/bull';
import { Webhook } from '../entities/webhook.entity';
import { WebhookDelivery } from '../entities/webhook-delivery.entity';
import { EmailTemplate } from '../entities/email-template.entity';
import { AlertEvent } from '../entities/alert-event.entity';
import { Operation } from '../entities/operation.entity';
import { AlertNotificationsService } from './alert-notifications.service';
import { AlertNotificationsController } from './alert-notifications.controller';
import { WebhooksResolver, EmailTemplatesResolver } from './alert-notifications.resolver';
import { EmailProcessor, EMAIL_QUEUE } from './processors/email.processor';
import { WebhookProcessor, WEBHOOK_QUEUE } from './processors/webhook.processor';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Webhook,
      WebhookDelivery,
      EmailTemplate,
      AlertEvent,
      Operation,
    ]),
    ConfigModule,
    BullModule.registerQueue(
      { name: EMAIL_QUEUE },
      { name: WEBHOOK_QUEUE },
    ),
  ],
  controllers: [AlertNotificationsController],
  providers: [
    AlertNotificationsService,
    WebhooksResolver,
    EmailTemplatesResolver,
    EmailProcessor,
    WebhookProcessor,
  ],
  exports: [AlertNotificationsService],
})
export class AlertNotificationsModule {}
