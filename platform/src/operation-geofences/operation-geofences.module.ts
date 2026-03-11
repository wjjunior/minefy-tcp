import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OperationGeofence } from '../entities/operation-geofence.entity';
import { Operation } from '../entities/operation.entity';
import { OperationGeofencesService } from './operation-geofences.service';
import { OperationGeofencesResolver } from './operation-geofences.resolver';

@Module({
  imports: [TypeOrmModule.forFeature([OperationGeofence, Operation])],
  providers: [OperationGeofencesService, OperationGeofencesResolver],
  exports: [OperationGeofencesService],
})
export class OperationGeofencesModule {}
