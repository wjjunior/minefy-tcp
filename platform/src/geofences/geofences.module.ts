import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Geofence } from '../entities/geofence.entity';
import { Operation } from '../entities/operation.entity';
import { GeofencesService } from './geofences.service';
import { GeofencesResolver } from './geofences.resolver';
import { PermissionGuard, ReadPermissionGuard } from './guards/permission.guard';

@Module({
  imports: [TypeOrmModule.forFeature([Geofence, Operation])],
  providers: [
    GeofencesService,
    GeofencesResolver,
    PermissionGuard,
    ReadPermissionGuard,
  ],
  exports: [GeofencesService],
})
export class GeofencesModule {}
