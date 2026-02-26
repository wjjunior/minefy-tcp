import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import {
  TelemetryReceivedEvent,
  DeviceConnectedEvent,
  DeviceDisconnectedEvent,
  DeviceRegisteredEvent,
} from '@minefy/types/telemetry-events.dto';

export interface RedisEventHandler {
  onTelemetryReceived(event: TelemetryReceivedEvent): void;
  onDeviceConnected(event: DeviceConnectedEvent): void;
  onDeviceDisconnected(event: DeviceDisconnectedEvent): void;
  onDeviceRegistered(event: DeviceRegisteredEvent): void;
}

@Injectable()
export class RedisSubscriberService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisSubscriberService.name);
  private subscriber!: Redis;
  private eventHandler: RedisEventHandler | null = null;

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = this.configService.get<number>('REDIS_PORT', 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD');

    this.subscriber = new Redis({
      host,
      port,
      password,
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        this.logger.warn(`Redis connection lost. Retrying in ${delay}ms...`);
        return delay;
      },
    });

    this.subscriber.on('error', (err) => {
      this.logger.error('Redis subscriber error:', err);
    });

    this.subscriber.on('connect', () => {
      this.logger.log('Redis subscriber connected successfully');
    });

    // Subscribe to all telemetry channels
    await this.subscriber.subscribe(
      'telemetry:received',
      'device:connected',
      'device:disconnected',
      'device:registered',
    );

    this.subscriber.on('message', (channel, message) => {
      this.handleMessage(channel, message);
    });

    this.logger.log('Subscribed to Redis channels: telemetry:*, device:*');
  }

  async onModuleDestroy() {
    if (this.subscriber) {
      await this.subscriber.quit();
      this.logger.log('Redis subscriber disconnected');
    }
  }

  setEventHandler(handler: RedisEventHandler) {
    this.eventHandler = handler;
  }

  private handleMessage(channel: string, message: string) {
    try {
      const data = JSON.parse(message);

      if (!this.eventHandler) {
        this.logger.warn('No event handler registered for Redis messages');
        return;
      }

      switch (channel) {
        case 'telemetry:received':
          this.eventHandler.onTelemetryReceived(data as TelemetryReceivedEvent);
          break;
        case 'device:connected':
          this.eventHandler.onDeviceConnected(data as DeviceConnectedEvent);
          break;
        case 'device:disconnected':
          this.eventHandler.onDeviceDisconnected(data as DeviceDisconnectedEvent);
          break;
        case 'device:registered':
          this.eventHandler.onDeviceRegistered(data as DeviceRegisteredEvent);
          break;
        default:
          this.logger.warn(`Unknown Redis channel: ${channel}`);
      }
    } catch (error) {
      this.logger.error(`Error parsing Redis message from ${channel}:`, error);
    }
  }
}
