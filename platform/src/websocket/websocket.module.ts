import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TelemetryGateway } from './telemetry.gateway';
import { RedisSubscriberService } from './redis-subscriber.service';

@Module({
  imports: [ConfigModule],
  providers: [TelemetryGateway, RedisSubscriberService],
  exports: [RedisSubscriberService],
})
export class WebSocketModule {}
