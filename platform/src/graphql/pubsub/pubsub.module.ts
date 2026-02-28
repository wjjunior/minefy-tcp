import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { RedisPubSubService } from './redis-pubsub.service';

@Module({
  imports: [ConfigModule],
  providers: [RedisPubSubService],
  exports: [RedisPubSubService],
})
export class PubsubModule {}
