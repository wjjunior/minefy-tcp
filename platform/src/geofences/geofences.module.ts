import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Geofence } from '../entities/geofence.entity';
import { Operation } from '../entities/operation.entity';
import { Vehicle } from '../entities/vehicle.entity';
import { GeofencesService } from './geofences.service';
import { GeofenceDetectionService } from './services/geofence-detection.service';
import { GeofencesResolver } from './geofences.resolver';
import { PermissionGuard, ReadPermissionGuard } from './guards/permission.guard';

@Module({
  imports: [TypeOrmModule.forFeature([Geofence, Operation, Vehicle])],
  providers: [
    GeofencesService,
    GeofenceDetectionService,
    GeofencesResolver,
    PermissionGuard,
    ReadPermissionGuard,
  ],
  exports: [GeofencesService, GeofenceDetectionService],
})
export class GeofencesModule {}
