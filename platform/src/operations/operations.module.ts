import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Operation } from '../entities/operation.entity';
import { Vehicle } from '../entities/vehicle.entity';
import { Geofence } from '../entities/geofence.entity';
import { AlertRule } from '../entities/alert-rule.entity';
import { OperationsService } from './operations.service';
import { OperationsController } from './operations.controller';
import { OperationsResolver } from './operations.resolver';
import { PermissionGuard, ReadPermissionGuard } from './guards/permission.guard';
import { DataloaderModule } from '../graphql/loaders/dataloader.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Operation, Vehicle, Geofence, AlertRule]),
    DataloaderModule,
  ],
  providers: [
    OperationsService,
    OperationsResolver,
    PermissionGuard,
    ReadPermissionGuard,
  ],
  controllers: [OperationsController],
  exports: [OperationsService],
})
export class OperationsModule {}
