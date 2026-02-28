import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';
import { TelemetryService } from './telemetry.service';
import { TelemetryResolver } from './telemetry.resolver';
import { Telemetry } from '../entities/telemetry.entity';
import { Device } from '../entities/device.entity';
import { Vehicle } from '../entities/vehicle.entity';
import { ReadPermissionGuard } from '../operations/guards/permission.guard';
import { PubsubModule } from '../graphql/pubsub';

/**
 * Telemetry GraphQL Module
 *
 * Provides:
 * - telemetryHistory query: Historical telemetry data with 7-day range limit
 * - routeReplay query: Route points with Douglas-Peucker simplification
 * - lastTelemetry query: Latest telemetry (Redis cache + PostgreSQL fallback)
 * - telemetryUpdate subscription: Real-time telemetry updates
 *
 * Guards:
 * - ReadPermissionGuard: Ensures only authorized users (viewer+) can access
 *
 * Multi-tenant:
 * - All queries filter by tenant from JWT context
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([Telemetry, Device, Vehicle]),
    ConfigModule,
    PubsubModule,
  ],
  providers: [
    TelemetryService,
    TelemetryResolver,
    ReadPermissionGuard,
  ],
  exports: [TelemetryService, TelemetryResolver],
})
export class TelemetryModule {}
