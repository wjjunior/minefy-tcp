import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OperationLoader } from './operation.loader';
import { VehicleLoader } from './vehicle.loader';
import { DeviceLoader } from './device.loader';
import { UserLoader } from './user.loader';
import { TenantLoader } from './tenant.loader';
import { TelemetryLoader } from './telemetry.loader';
import { Operation } from '../../entities/operation.entity';
import { Vehicle } from '../../entities/vehicle.entity';
import { Device } from '../../entities/device.entity';
import { User } from '../../entities/user.entity';
import { Tenant } from '../../entities/tenant.entity';
import { Telemetry } from '../../entities/telemetry.entity';

/**
 * DataLoader Module
 * 
 * Provides DataLoaders for batching and caching database queries
 * to solve the N+1 problem in GraphQL resolvers.
 * 
 * All loaders are REQUEST scoped to ensure cache is per-request
 * and doesn't leak data between different requests.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      Operation,
      Vehicle,
      Device,
      User,
      Tenant,
      Telemetry,
    ]),
  ],
  providers: [
    OperationLoader,
    VehicleLoader,
    DeviceLoader,
    UserLoader,
    TenantLoader,
    TelemetryLoader,
  ],
  exports: [
    OperationLoader,
    VehicleLoader,
    DeviceLoader,
    UserLoader,
    TenantLoader,
    TelemetryLoader,
  ],
})
export class DataloaderModule {}
