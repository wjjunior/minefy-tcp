import { Processor, Process, OnQueueFailed, OnQueueCompleted } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { createHmac } from 'crypto';
import { WebhookJobData, NotificationJobType } from '../types/notification.types';
import {
  WebhookDelivery,
  WebhookDeliveryStatus,
} from '../../entities/webhook-delivery.entity';
import { Webhook } from '../../entities/webhook.entity';

export const WEBHOOK_QUEUE = 'webhook-notifications';

@Processor(WEBHOOK_QUEUE)
export class WebhookProcessor {
  private readonly logger = new Logger(WebhookProcessor.name);
  private readonly DEFAULT_TIMEOUT_MS = 30000; // 30 seconds
  private readonly MAX_RETRY_DELAY_MS = 3600000; // 1 hour

  constructor(
    @InjectRepository(WebhookDelivery)
    private readonly deliveryRepo: Repository<WebhookDelivery>,
    @InjectRepository(Webhook)
    private readonly webhookRepo: Repository<Webhook>,
    @InjectQueue(WEBHOOK_QUEUE)
    private readonly webhookQueue: Queue,
  ) {}

  @Process(NotificationJobType.WEBHOOK)
  async handleWebhookJob(job: Job<WebhookJobData>): Promise<void> {
    const { webhookId, deliveryId, url, eventType, payload, secretKey, attemptCount, maxRetries } = job.data;

    this.logger.log(`Processing webhook job ${job.id} for ${url} (attempt ${attemptCount + 1})`);

    try {
      const result = await this.sendWebhook(url, eventType, payload, secretKey);

      // Update delivery record
      await this.deliveryRepo.update(
        { id: deliveryId },
        {
          status: WebhookDeliveryStatus.SUCCESS,
          responseStatus: result.status,
          responseBody: result.body?.substring(0, 1000), // Limit response body size
          attemptCount: attemptCount + 1,
        },
      );

      // Update webhook last_used_at
      await this.webhookRepo.update(
        { id: webhookId },
        {
          lastUsedAt: new Date(),
          failureCount: 0,
        },
      );

      this.logger.log(`Webhook delivered successfully to ${url} (${result.status})`);
    } catch (error) {
      await this.handleWebhookFailure(job.data, error as Error, deliveryId);
    }
  }

  @Process(NotificationJobType.WEBHOOK_RETRY)
  async handleWebhookRetryJob(job: Job<WebhookJobData>): Promise<void> {
    // Retry job uses the same logic as the original webhook job
    await this.handleWebhookJob(job);
  }

  private async sendWebhook(
    url: string,
    eventType: string,
    payload: Record<string, unknown>,
    secretKey: string,
  ): Promise<{ status: number; body: string }> {
    const timestamp = Date.now();
    const body = JSON.stringify(payload);
    const signature = this.generateSignature(body, secretKey, timestamp);

    const axios = require('axios');
    const response = await axios.post(url, payload, {
      headers: {
        'Content-Type': 'application/json',
        'X-Minefy-Webhook-ID': `${timestamp}`,
        'X-Minefy-Event-Type': eventType,
        'X-Minefy-Signature': signature,
        'X-Minefy-Timestamp': timestamp,
        'User-Agent': 'Minefy-Webhook/1.0',
      },
      timeout: this.DEFAULT_TIMEOUT_MS,
      validateStatus: () => true, // Don't throw on non-2xx status
    });

    if (response.status < 200 || response.status >= 300) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return {
      status: response.status,
      body: typeof response.data === 'string' ? response.data : JSON.stringify(response.data),
    };
  }

  private generateSignature(payload: string, secret: string, timestamp: number): string {
    const data = `${timestamp}.${payload}`;
    return createHmac('sha256', secret).update(data).digest('hex');
  }

  private async handleWebhookFailure(
    jobData: WebhookJobData,
    error: Error,
    deliveryId: number,
  ): Promise<void> {
    const { webhookId, url, attemptCount, maxRetries } = jobData;
    const newAttemptCount = attemptCount + 1;

    this.logger.warn(
      `Webhook delivery failed to ${url} (attempt ${newAttemptCount}/${maxRetries + 1}): ${error.message}`,
    );

    if (newAttemptCount <= maxRetries) {
      // Calculate exponential backoff delay
      const delayMs = this.calculateBackoffDelay(newAttemptCount);
      const nextRetryAt = new Date(Date.now() + delayMs);

      // Update delivery status to retrying
      await this.deliveryRepo.update(
        { id: deliveryId },
        {
          status: WebhookDeliveryStatus.RETRYING,
          attemptCount: newAttemptCount,
          errorMessage: error.message,
          nextRetryAt,
        },
      );

      // Schedule retry job
      await this.webhookQueue.add(
        NotificationJobType.WEBHOOK_RETRY,
        {
          ...jobData,
          attemptCount: newAttemptCount,
        },
        {
          delay: delayMs,
          attempts: 1, // Don't use Bull's retry, we handle it manually
        },
      );

      this.logger.log(`Scheduled webhook retry for ${url} in ${delayMs}ms`);
    } else {
      // Max retries reached
      await this.deliveryRepo.update(
        { id: deliveryId },
        {
          status: WebhookDeliveryStatus.FAILED,
          attemptCount: newAttemptCount,
          errorMessage: error.message,
        },
      );

      // Increment webhook failure count
      await this.webhookRepo.increment({ id: webhookId }, 'failureCount', 1);

      this.logger.error(`Webhook delivery permanently failed to ${url} after ${newAttemptCount} attempts`);
    }
  }

  private calculateBackoffDelay(attemptCount: number): number {
    // Exponential backoff with jitter: 2^attempt * 1000ms + random(0-1000ms)
    const baseDelay = Math.min(
      Math.pow(2, attemptCount) * 1000,
      this.MAX_RETRY_DELAY_MS,
    );
    const jitter = Math.floor(Math.random() * 1000);
    return baseDelay + jitter;
  }

  @OnQueueCompleted()
  onCompleted(job: Job): void {
    this.logger.log(`Webhook job ${job.id} completed`);
  }

  @OnQueueFailed()
  onFailed(job: Job, error: Error): void {
    this.logger.error(`Webhook job ${job.id} failed:`, error.message);
  }
}
