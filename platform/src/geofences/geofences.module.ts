import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Geofence } from '../entities/geofence.entity';
import { Operation } from '../entities/operation.entity';
import { GeofencesService } from './geofences.service';
import { GeofencesResolver } from './geofences.resolver';
import { GeofenceDetectionService } from './services/geofence-detection.service';
import { PermissionGuard, ReadPermissionGuard } from './guards/permission.guard';
import { WebSocketModule } from '../websocket/websocket.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Geofence, Operation]),
    WebSocketModule,
  ],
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
