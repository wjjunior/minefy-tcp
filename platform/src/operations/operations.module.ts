import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Operation } from '../entities/operation.entity';
import { Vehicle } from '../entities/vehicle.entity';
import { Geofence } from '../entities/geofence.entity';
import { AlertRule } from '../entities/alert-rule.entity';
import { OperationsService } from './operations.service';
import { OperationsController } from './operations.controller';
import { OperationsResolver } from './operations.resolver';

@Module({
  imports: [TypeOrmModule.forFeature([Operation, Vehicle, Geofence, AlertRule])],
  providers: [OperationsService, OperationsResolver],
  controllers: [OperationsController],
  exports: [OperationsService],
})
export class OperationsModule {}
