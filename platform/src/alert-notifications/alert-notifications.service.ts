import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import Redis from 'ioredis';
import { Webhook, WebhookStatus } from '../entities/webhook.entity';
import { WebhookDelivery, WebhookDeliveryStatus } from '../entities/webhook-delivery.entity';
import { EmailTemplate } from '../entities/email-template.entity';
import { AlertEvent } from '../entities/alert-event.entity';
import { NotificationJobType, EmailJobData, WebhookJobData } from './types/notification.types';
import { EMAIL_QUEUE } from './processors/email.processor';
import { WEBHOOK_QUEUE } from './processors/webhook.processor';
import { defaultAlertEmailTemplate, renderAlertEmailTemplate } from './templates/alert-email.template';
import { createHmac } from 'crypto';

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

@Injectable()
export class AlertNotificationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AlertNotificationsService.name);
  private subscriber!: Redis;

  constructor(
    @InjectRepository(Webhook)
    private readonly webhookRepo: Repository<Webhook>,
    @InjectRepository(WebhookDelivery)
    private readonly deliveryRepo: Repository<WebhookDelivery>,
    @InjectRepository(EmailTemplate)
    private readonly emailTemplateRepo: Repository<EmailTemplate>,
    @InjectRepository(AlertEvent)
    private readonly alertEventRepo: Repository<AlertEvent>,
    @InjectQueue(EMAIL_QUEUE)
    private readonly emailQueue: Queue,
    @InjectQueue(WEBHOOK_QUEUE)
    private readonly webhookQueue: Queue,
    private readonly dataSource: DataSource,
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

    // Subscribe to alert:triggered channel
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

  private async handleAlertTriggered(message: string): Promise<void> {
    try {
      const payload: AlertTriggeredPayload = JSON.parse(message);
      this.logger.log(`Handling alert notification for event ${payload.alertEventId}`);

      // Check if channels include email or webhook
      const hasEmail = payload.channels.includes('email');
      const hasWebhook = payload.channels.includes('webhook');

      if (hasEmail) {
        await this.queueEmailNotification(payload);
      }

      if (hasWebhook) {
        await this.queueWebhookNotifications(payload);
      }
    } catch (error) {
      this.logger.error('Error handling alert:triggered for notifications:', error);
    }
  }

  private async queueEmailNotification(payload: AlertTriggeredPayload): Promise<void> {
    try {
      // Get alert event details with relations
      const alertEvent = await this.alertEventRepo.findOne({
        where: { id: payload.alertEventId },
        relations: ['vehicle', 'device', 'alertRule', 'alertRule.operation'],
      });

      if (!alertEvent) {
        this.logger.warn(`AlertEvent ${payload.alertEventId} not found for email notification`);
        return;
      }

      // Get operation users to notify
      const users = await this.getOperationUsers(payload.operationId);
      
      if (users.length === 0) {
        this.logger.warn(`No users found to notify for operation ${payload.operationId}`);
        return;
      }

      // Get email template
      const template = await this.getEmailTemplate(payload.operationId, payload.ruleType);
      
      // Render email content
      const emailContent = this.renderEmailContent(alertEvent, template);

      // Queue email jobs for each user
      for (const user of users) {
        if (user.email) {
          const jobData: EmailJobData = {
            to: user.email,
            subject: emailContent.subject,
            htmlContent: emailContent.html,
            textContent: emailContent.text,
            alertEventId: payload.alertEventId,
            operationId: payload.operationId,
          };

          await this.emailQueue.add(NotificationJobType.EMAIL, jobData);
          this.logger.log(`Queued email notification to ${user.email}`);
        }
      }
    } catch (error) {
      this.logger.error('Error queueing email notification:', error);
    }
  }

  private async queueWebhookNotifications(payload: AlertTriggeredPayload): Promise<void> {
    try {
      // Get active webhooks for this operation
      const webhooks = await this.webhookRepo.find({
        where: {
          operationId: payload.operationId,
          status: WebhookStatus.ACTIVE,
        },
      });

      if (webhooks.length === 0) {
        this.logger.debug(`No active webhooks found for operation ${payload.operationId}`);
        return;
      }

      // Get alert event details
      const alertEvent = await this.alertEventRepo.findOne({
        where: { id: payload.alertEventId },
        relations: ['vehicle', 'device', 'alertRule'],
      });

      // Prepare webhook payload
      const webhookPayload = {
        event: 'alert.triggered',
        timestamp: new Date().toISOString(),
        data: {
          alertEventId: payload.alertEventId,
          alertRuleId: payload.alertRuleId,
          ruleType: payload.ruleType,
          vehicleId: payload.vehicleId,
          deviceId: payload.deviceId,
          operationId: payload.operationId,
          triggerValue: payload.triggerValue,
          triggeredAt: payload.triggeredAt,
          vehicle: alertEvent?.vehicle ? {
            id: alertEvent.vehicle.id,
            plate: alertEvent.vehicle.plate,
            model: alertEvent.vehicle.model,
          } : null,
          device: alertEvent?.device ? {
            id: alertEvent.device.id,
            imei: alertEvent.device.imei,
            deviceId: alertEvent.device.deviceId,
          } : null,
        },
      };

      // Queue webhook jobs for each webhook
      for (const webhook of webhooks) {
        // Check if webhook is subscribed to this event type
        if (webhook.events && webhook.events.length > 0) {
          if (!webhook.events.includes('alert.triggered') && !webhook.events.includes('*')) {
            continue;
          }
        }

        // Create delivery record
        const timestamp = Date.now();
        const body = JSON.stringify(webhookPayload);
        const signature = this.generateSignature(body, webhook.secretKey, timestamp);

        const delivery = this.deliveryRepo.create({
          webhookId: webhook.id,
          eventType: 'alert.triggered',
          payload: webhookPayload,
          status: WebhookDeliveryStatus.PENDING,
          signature,
          attemptCount: 0,
        });

        await this.deliveryRepo.save(delivery);

        // Queue webhook job
        const jobData: WebhookJobData = {
          webhookId: webhook.id,
          deliveryId: delivery.id,
          url: webhook.url,
          eventType: 'alert.triggered',
          payload: webhookPayload,
          secretKey: webhook.secretKey,
          attemptCount: 0,
          maxRetries: webhook.retryCount,
        };

        await this.webhookQueue.add(NotificationJobType.WEBHOOK, jobData);
        this.logger.log(`Queued webhook notification to ${webhook.url}`);
      }
    } catch (error) {
      this.logger.error('Error queueing webhook notifications:', error);
    }
  }

  private async getOperationUsers(operationId: number): Promise<{ email: string }[]> {
    const result = await this.dataSource.query(
      `SELECT u.email 
       FROM users u
       INNER JOIN operation_users ou ON u.id = ou.user_id
       WHERE ou.operation_id = $1 AND u.status = 'active'`,
      [operationId],
    );
    return result;
  }

  private async getEmailTemplate(
    operationId: number,
    ruleType: string,
  ): Promise<{ subject: string; html: string; text?: string } | null> {
    // Try to find a custom template for this operation and rule type
    const template = await this.emailTemplateRepo.findOne({
      where: {
        operationId,
        name: ruleType,
      },
    });

    if (template) {
      return {
        subject: template.subject,
        html: template.htmlContent,
        text: template.textContent || undefined,
      };
    }

    return null;
  }

  private renderEmailContent(
    alertEvent: AlertEvent,
    template: { subject: string; html: string; text?: string } | null,
  ): { subject: string; html: string; text?: string } {
    const alertData = {
      alertType: alertEvent.alertRule?.type || 'Unknown',
      severity: this.getSeverityLabel(alertEvent.alertRule?.type),
      severityClass: this.getSeverityClass(alertEvent.alertRule?.type),
      alertTitle: `${alertEvent.alertRule?.type?.toUpperCase()} Alert Triggered`,
      vehicleName: alertEvent.vehicle?.plate || `Vehicle ${alertEvent.vehicleId}`,
      deviceId: String(alertEvent.deviceId),
      operationName: alertEvent.alertRule?.operation?.name || `Operation ${alertEvent.alertRule?.operationId}`,
      triggerValue: alertEvent.triggerValue,
      location: this.formatLocation(alertEvent.position),
      timestamp: new Date(alertEvent.triggeredAt).toLocaleString(),
      dashboardUrl: `${this.configService.get('APP_URL', 'https://app.minefy.io')}/alerts/${alertEvent.id}`,
    };

    if (template) {
      return {
        subject: renderAlertEmailTemplate(template.subject, alertData),
        html: renderAlertEmailTemplate(template.html, alertData),
        text: template.text ? renderAlertEmailTemplate(template.text, alertData) : undefined,
      };
    }

    // Use default template
    return {
      subject: `[${alertData.severity}] ${alertData.alertTitle} - ${alertData.vehicleName}`,
      html: renderAlertEmailTemplate(defaultAlertEmailTemplate, alertData),
      text: this.generatePlainTextContent(alertData),
    };
  }

  private getSeverityLabel(alertType?: string): string {
    const criticalTypes = ['offline', 'fuel_drop'];
    const warningTypes = ['speed', 'rpm', 'geofence'];
    
    if (!alertType) return 'Info';
    if (criticalTypes.includes(alertType)) return 'Critical';
    if (warningTypes.includes(alertType)) return 'Warning';
    return 'Info';
  }

  private getSeverityClass(alertType?: string): string {
    const severity = this.getSeverityLabel(alertType);
    return `alert-${severity.toLowerCase()}`;
  }

  private formatLocation(position: object | undefined): string {
    if (!position || typeof position !== 'object') return 'Unknown';
    const pos = position as { coordinates?: [number, number] };
    if (pos.coordinates && Array.isArray(pos.coordinates)) {
      return `${pos.coordinates[1].toFixed(6)}, ${pos.coordinates[0].toFixed(6)}`;
    }
    return 'Unknown';
  }

  private generatePlainTextContent(data: Record<string, string>): string {
    return `
${data.severity} Alert: ${data.alertTitle}

Alert Type: ${data.alertType}
Vehicle: ${data.vehicleName}
Device ID: ${data.deviceId}
Operation: ${data.operationName}
Triggered Value: ${data.triggerValue}
Location: ${data.location}
Timestamp: ${data.timestamp}

View in Dashboard: ${data.dashboardUrl}

---
This is an automated alert from the Minefy Fleet Management System.
    `.trim();
  }

  private generateSignature(payload: string, secret: string, timestamp: number): string {
    const data = `${timestamp}.${payload}`;
    return createHmac('sha256', secret).update(data).digest('hex');
  }

  // Public API methods
  async sendEmailNotification(data: {
    to: string;
    subject: string;
    htmlContent: string;
    textContent?: string;
    alertEventId: string;
    operationId: number;
  }): Promise<void> {
    const jobData: EmailJobData = {
      to: data.to,
      subject: data.subject,
      htmlContent: data.htmlContent,
      textContent: data.textContent,
      alertEventId: data.alertEventId,
      operationId: data.operationId,
    };

    await this.emailQueue.add(NotificationJobType.EMAIL, jobData);
    this.logger.log(`Queued email notification to ${data.to}`);
  }

  async sendWebhookNotification(data: {
    webhookId: number;
    url: string;
    eventType: string;
    payload: Record<string, unknown>;
    secretKey: string;
  }): Promise<void> {
    // Create delivery record
    const timestamp = Date.now();
    const body = JSON.stringify(data.payload);
    const signature = this.generateSignature(body, data.secretKey, timestamp);

    const delivery = this.deliveryRepo.create({
      webhookId: data.webhookId,
      eventType: data.eventType,
      payload: data.payload,
      status: WebhookDeliveryStatus.PENDING,
      signature,
      attemptCount: 0,
    });

    await this.deliveryRepo.save(delivery);

    const jobData: WebhookJobData = {
      webhookId: data.webhookId,
      deliveryId: delivery.id,
      url: data.url,
      eventType: data.eventType,
      payload: data.payload,
      secretKey: data.secretKey,
      attemptCount: 0,
      maxRetries: 3,
    };

    await this.webhookQueue.add(NotificationJobType.WEBHOOK, jobData);
    this.logger.log(`Queued webhook notification to ${data.url}`);
  }

  async verifyWebhookSignature(
    payload: string,
    signature: string,
    secret: string,
    timestamp: number,
  ): Promise<boolean> {
    const expectedSignature = createHmac('sha256', secret)
      .update(`${timestamp}.${payload}`)
      .digest('hex');
    
    // Use timing-safe comparison
    try {
      const { timingSafeEqual } = await import('crypto');
      const sigBuffer = Buffer.from(signature, 'hex');
      const expectedBuffer = Buffer.from(expectedSignature, 'hex');
      
      if (sigBuffer.length !== expectedBuffer.length) {
        return false;
      }
      
      return timingSafeEqual(sigBuffer, expectedBuffer);
    } catch {
      return signature === expectedSignature;
    }
  }
}
