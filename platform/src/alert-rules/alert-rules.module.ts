import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AlertRule } from '../entities/alert-rule.entity';
import { Operation } from '../entities/operation.entity';
import { Geofence } from '../entities/geofence.entity';
import { Vehicle } from '../entities/vehicle.entity';
import { AlertRulesService } from './alert-rules.service';
import { AlertRulesResolver } from './alert-rules.resolver';
import { PermissionGuard, ReadPermissionGuard } from './guards/permission.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([AlertRule, Operation, Geofence, Vehicle]),
  ],
  providers: [
    AlertRulesService,
    AlertRulesResolver,
    PermissionGuard,
    ReadPermissionGuard,
  ],
  exports: [AlertRulesService],
})
export class AlertRulesModule {}
