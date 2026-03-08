import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import Redis from 'ioredis';
import { Geofence } from '../entities/geofence.entity';
import { Operation } from '../entities/operation.entity';
import { Vehicle } from '../entities/vehicle.entity';
import { GeofencesService } from './geofences.service';
import { GeofenceDetectionService } from './services/geofence-detection.service';
import { GeofencesResolver } from './geofences.resolver';
import { PermissionGuard, ReadPermissionGuard } from './guards/permission.guard';

const redisFactory = (name: string) => ({
  provide: name,
  useFactory: (configService: ConfigService) => {
    return new Redis({
      host: configService.get<string>('REDIS_HOST', 'localhost'),
      port: configService.get<number>('REDIS_PORT', 6379),
      password: configService.get<string>('REDIS_PASSWORD'),
      retryStrategy: (times: number) => Math.min(times * 50, 2000),
    });
  },
  inject: [ConfigService],
});

@Module({
  imports: [TypeOrmModule.forFeature([Geofence, Operation, Vehicle])],
  providers: [
    GeofencesService,
    GeofenceDetectionService,
    GeofencesResolver,
    PermissionGuard,
    ReadPermissionGuard,
    redisFactory('REDIS_MAIN'),
    redisFactory('REDIS_SUBSCRIBER'),
  ],
  exports: [GeofencesService, GeofenceDetectionService],
})
export class GeofencesModule {}
