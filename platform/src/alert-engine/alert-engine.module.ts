import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { BullModule } from '@nestjs/bull';
import { AlertRule } from '../entities/alert-rule.entity';
import { AlertEvent } from '../entities/alert-event.entity';
import { AlertEngineService } from './alert-engine.service';
import { OfflineAlertProcessor, OFFLINE_ALERT_QUEUE } from './offline-alert.processor';

@Module({
  imports: [
    TypeOrmModule.forFeature([AlertRule, AlertEvent]),
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        redis: {
          host: config.get<string>('REDIS_HOST', 'localhost'),
          port: config.get<number>('REDIS_PORT', 6379),
          password: config.get<string>('REDIS_PASSWORD'),
        },
      }),
    }),
    BullModule.registerQueue({
      name: OFFLINE_ALERT_QUEUE,
    }),
  ],
  providers: [AlertEngineService, OfflineAlertProcessor],
  exports: [AlertEngineService],
})
export class AlertEngineModule {}
