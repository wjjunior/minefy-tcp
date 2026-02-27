import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TelemetryResolver } from './telemetry.resolver';
import { TelemetryService } from './telemetry.service';
import { Telemetry } from '../entities/telemetry.entity';
import { Device } from '../entities/device.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Telemetry,
      Device,
    ]),
  ],
  providers: [TelemetryResolver, TelemetryService],
  exports: [TelemetryService],
})
export class TelemetryModule {}