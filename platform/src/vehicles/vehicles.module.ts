import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Vehicle } from '../entities/vehicle.entity';
import { Operation } from '../entities/operation.entity';
import { Device } from '../entities/device.entity';
import { Telemetry } from '../entities/telemetry.entity';
import { VehiclesService } from './vehicles.service';
import { VehiclesResolver } from './vehicles.resolver';
import { VehiclesController } from './vehicles.controller';
import { DataloaderModule } from '../graphql/loaders/dataloader.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Vehicle, Operation, Device, Telemetry]),
    DataloaderModule,
  ],
  providers: [VehiclesService, VehiclesResolver],
  controllers: [VehiclesController],
  exports: [VehiclesService],
})
export class VehiclesModule {}
