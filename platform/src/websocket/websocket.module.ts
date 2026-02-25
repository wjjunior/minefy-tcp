import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TelemetryGateway } from './telemetry.gateway';
import { WsJwtGuard } from './ws-jwt.guard';
import { RedisSubscriberService } from './redis-subscriber.service';
import { WebSocketMetricsController } from './websocket-metrics.controller';

@Module({
  imports: [
    ConfigModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: '15m' },
      }),
    }),
  ],
  controllers: [WebSocketMetricsController],
  providers: [TelemetryGateway, RedisSubscriberService, WsJwtGuard],
  exports: [TelemetryGateway, RedisSubscriberService],
})
export class WebSocketModule {}

