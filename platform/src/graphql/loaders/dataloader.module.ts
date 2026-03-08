import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataloaderService } from './dataloader.service';
import { VehicleLoader } from './vehicle.loader';
import { DeviceLoader } from './device.loader';
import { OperationLoader } from './operation.loader';
import { TenantLoader } from './tenant.loader';
import { UserLoader } from './user.loader';
import { TelemetryLoader } from './telemetry.loader';
import { Vehicle } from '../../entities/vehicle.entity';
import { Device } from '../../entities/device.entity';
import { Operation } from '../../entities/operation.entity';
import { Telemetry } from '../../entities/telemetry.entity';
import { Tenant } from '../../entities/tenant.entity';
import { User } from '../../entities/user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Vehicle, Device, Operation, Telemetry, Tenant, User]),
  ],
  providers: [
    DataloaderService,
    VehicleLoader,
    DeviceLoader,
    OperationLoader,
    TenantLoader,
    UserLoader,
    TelemetryLoader,
  ],
  exports: [
    DataloaderService,
    VehicleLoader,
    DeviceLoader,
    OperationLoader,
    TenantLoader,
    UserLoader,
    TelemetryLoader,
  ],
})
export class DataloaderModule {}
