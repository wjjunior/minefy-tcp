import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { AlertEventsService } from './alert-events.service';
import { AlertEventsResolver } from './alert-events.resolver';
import { AlertNotificationService } from './alert-notification.service';
import { AlertEventPermissionGuard, AlertEventReadPermissionGuard } from './guards/permission.guard';
import { AlertEvent } from '../entities/alert-event.entity';
import { AlertRule } from '../entities/alert-rule.entity';
import { Operation } from '../entities/operation.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([AlertEvent, AlertRule, Operation]),
    ConfigModule,
  ],
  providers: [
    AlertEventsService,
    AlertEventsResolver,
    AlertNotificationService,
    AlertEventPermissionGuard,
    AlertEventReadPermissionGuard,
  ],
  exports: [AlertEventsService, AlertNotificationService],
})
export class AlertEventsModule {}
