import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlertEventsService } from './alert-events.service';
import { AlertEventsResolver } from './alert-events.resolver';
import { AlertEventPermissionGuard, AlertEventReadPermissionGuard } from './guards/permission.guard';
import { AlertEvent } from '../entities/alert-event.entity';
import { AlertRule } from '../entities/alert-rule.entity';
import { Operation } from '../entities/operation.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([AlertEvent, AlertRule, Operation]),
  ],
  providers: [
    AlertEventsService,
    AlertEventsResolver,
    AlertEventPermissionGuard,
    AlertEventReadPermissionGuard,
  ],
  exports: [AlertEventsService],
})
export class AlertEventsModule {}
