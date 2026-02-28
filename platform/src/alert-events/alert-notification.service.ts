import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PubSub } from 'graphql-subscriptions';
import Redis from 'ioredis';
import { AlertEventsService } from './alert-events.service';

// Singleton PubSub instance shared with resolver
export const alertPubSub = new PubSub();

interface AlertTriggeredPayload {
  alertEventId: string;
  alertRuleId: number;
  ruleType: string;
  vehicleId: number;
  deviceId: number;
  operationId: number;
  triggerValue: string;
  triggeredAt: string;
  channels: string[];
}

/**
 * Service that listens to Redis 'alert:triggered' channel
 * and publishes GraphQL subscription events
 */
@Injectable()
export class AlertNotificationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AlertNotificationService.name);
  private subscriber!: Redis;
  // Rate limiter: userId -> lastNotificationTime
  private rateLimiter = new Map<string, number>();
  private readonly RATE_LIMIT_MS = 1000; // 1 second

  constructor(
    private readonly alertEventsService: AlertEventsService,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit(): Promise<void> {
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = this.configService.get<number>('REDIS_PORT', 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD');

    this.subscriber = new Redis({
      host,
      port,
      password,
      retryStrategy: (times: number) => Math.min(times * 50, 2000),
    });

    this.subscriber.on('error', (err) => {
      this.logger.error('Redis subscriber error:', err);
    });

    await this.subscriber.subscribe('alert:triggered');
    this.logger.log('Subscribed to Redis channel: alert:triggered');

    this.subscriber.on('message', (channel, message) => {
      if (channel === 'alert:triggered') {
        this.handleAlertTriggered(message);
      }
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.subscriber) {
      await this.subscriber.unsubscribe('alert:triggered');
      await this.subscriber.quit();
    }
  }

  /**
   * Check if user is within rate limit
   */
  isWithinRateLimit(userId: string): boolean {
    const now = Date.now();
    const lastTime = this.rateLimiter.get(userId);
    
    if (!lastTime || (now - lastTime) >= this.RATE_LIMIT_MS) {
      this.rateLimiter.set(userId, now);
      return true;
    }
    
    return false;
  }

  /**
   * Clean up old rate limit entries periodically
   */
  cleanupRateLimiter(): void {
    const now = Date.now();
    for (const [userId, lastTime] of this.rateLimiter.entries()) {
      if ((now - lastTime) >= this.RATE_LIMIT_MS * 2) {
        this.rateLimiter.delete(userId);
      }
    }
  }

  private async handleAlertTriggered(message: string): Promise<void> {
    try {
      const payload: AlertTriggeredPayload = JSON.parse(message);
      this.logger.log(`Received alert:triggered for event ${payload.alertEventId}`);

      // Fetch complete alert event with relations
      const alertEvent = await this.alertEventsService.findOneWithRelations(
        payload.alertEventId,
      );

      if (!alertEvent) {
        this.logger.warn(`AlertEvent ${payload.alertEventId} not found`);
        return;
      }

      // Publish to GraphQL subscription
      await alertPubSub.publish('alertEventCreated', {
        alertEventCreated: alertEvent,
      });

      this.logger.log(`Published alertEventCreated for event ${payload.alertEventId}`);
    } catch (error) {
      this.logger.error('Error handling alert:triggered message:', error);
    }
  }
}
