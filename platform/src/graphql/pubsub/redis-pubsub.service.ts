import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisPubSub } from 'graphql-redis-subscriptions';
import Redis from 'ioredis';

/**
 * Redis PubSub Service for GraphQL Subscriptions
 * Replaces in-memory PubSub for production multi-instance support
 */
@Injectable()
export class RedisPubSubService {
  private pubSub: RedisPubSub;

  constructor(private configService: ConfigService) {
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = this.configService.get<number>('REDIS_PORT', 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD');

    const options: Redis.RedisOptions = {
      host,
      port,
      password,
      retryStrategy: (times) => {
        const delay = Math.min(times * 50, 2000);
        return delay;
      },
    };

    this.pubSub = new RedisPubSub({
      publisher: new Redis(options),
      subscriber: new Redis(options),
    });
  }

  /**
   * Get the Redis PubSub instance
   */
  getPubSub(): RedisPubSub {
    return this.pubSub;
  }

  /**
   * Publish an event to a channel
   */
  async publish<T>(triggerName: string, payload: T): Promise<void> {
    await this.pubSub.publish(triggerName, payload);
  }

  /**
   * Subscribe to a channel
   */
  async subscribe<T>(triggerName: string): Promise<AsyncIterator<T>> {
    return this.pubSub.asyncIterableIterator<T>(triggerName);
  }
}
