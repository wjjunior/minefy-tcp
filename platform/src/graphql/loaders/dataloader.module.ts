import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataloaderService } from './dataloader.service';
import { Vehicle } from '../../entities/vehicle.entity';
import { Telemetry } from '../../entities/telemetry.entity';
import { Tenant } from '../../entities/tenant.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Vehicle, Telemetry, Tenant]),
  ],
  providers: [DataloaderService],
  exports: [DataloaderService],
})
export class DataloaderModule {}
