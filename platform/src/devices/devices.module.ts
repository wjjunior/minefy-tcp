import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DevicesResolver } from './devices.resolver';
import { DevicesService } from './devices.service';
import { Device } from '../entities/device.entity';
import { Vehicle } from '../entities/vehicle.entity';
import { Telemetry } from '../entities/telemetry.entity';
import { Tenant } from '../entities/tenant.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Device,
      Vehicle,
      Telemetry,
      Tenant,
    ]),
  ],
  providers: [DevicesResolver, DevicesService],
  exports: [DevicesService],
})
export class DevicesModule {}