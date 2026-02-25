import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TelemetryGateway } from './telemetry.gateway';
import { RedisSubscriberService } from './redis-subscriber.service';
import { WebSocketMetricsController } from './websocket-metrics.controller';

@Module({
  imports: [ConfigModule],
  controllers: [WebSocketMetricsController],
  providers: [TelemetryGateway, RedisSubscriberService],
  exports: [RedisSubscriberService],
})
export class WebSocketModule {}
