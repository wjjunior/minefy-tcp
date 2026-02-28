import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Device } from '../entities/device.entity';
import { Vehicle } from '../entities/vehicle.entity';
import { Telemetry } from '../entities/telemetry.entity';
import { Tenant } from '../entities/tenant.entity';
import { DevicesService } from './devices.service';
import { DevicesResolver } from './devices.resolver';
import { PermissionGuard, ReadPermissionGuard } from '../operations/guards/permission.guard';
import { DataloaderModule } from '../graphql/loaders/dataloader.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Device, Vehicle, Telemetry, Tenant]),
    DataloaderModule,
  ],
  providers: [
    DevicesService,
    DevicesResolver,
    PermissionGuard,
    ReadPermissionGuard,
  ],
  exports: [DevicesService],
})
export class DevicesModule {}