import {
  Controller,
  Post,
  Body,
  UseGuards,
  ValidationPipe,
  UsePipes,
  Headers,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AlertNotificationsService } from './alert-notifications.service';
import { SendEmailDto } from './dto/send-email.dto';
import { SendWebhookDto } from './dto/send-webhook.dto';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Webhook } from '../entities/webhook.entity';
import { ConfigService } from '@nestjs/config';

@Controller('api/alerts')
@UseGuards(JwtAuthGuard)
@UsePipes(new ValidationPipe({ transform: true }))
export class AlertNotificationsController {
  constructor(
    private readonly notificationsService: AlertNotificationsService,
    @InjectRepository(Webhook)
    private readonly webhookRepo: Repository<Webhook>,
    private readonly configService: ConfigService,
  ) {}

  /**
   * POST /api/alerts/notify/email
   * Queue an email notification for an alert
   */
  @Post('notify/email')
  async sendEmailAlert(@Body() dto: SendEmailDto): Promise<{ success: boolean; message: string }> {
    await this.notificationsService.sendEmailNotification({
      to: dto.to,
      subject: dto.subject || `Alert Notification`,
      htmlContent: dto.htmlContent || '<p>Alert notification</p>',
      textContent: dto.textContent,
      alertEventId: dto.alertEventId,
      operationId: dto.operationId,
    });

    return {
      success: true,
      message: 'Email notification queued successfully',
    };
  }

  /**
   * POST /api/alerts/webhook
   * Send a webhook notification with signature validation
   */
  @Post('webhook')
  async sendWebhook(
    @Body() dto: SendWebhookDto,
    @Headers('x-minefy-signature') signature: string,
    @Headers('x-minefy-timestamp') timestamp: string,
  ): Promise<{ success: boolean; message: string }> {
    // Get webhook configuration
    const webhook = await this.webhookRepo.findOne({
      where: { id: parseInt(dto.webhookId) },
    });

    if (!webhook) {
      throw new BadRequestException('Webhook not found');
    }

    // Verify signature if provided
    if (signature && timestamp) {
      const payload = JSON.stringify(dto.payload);
      const timestampNum = parseInt(timestamp, 10);
      
      // Check timestamp is within 5 minutes
      const now = Date.now();
      if (Math.abs(now - timestampNum) > 5 * 60 * 1000) {
        throw new UnauthorizedException('Request timestamp too old');
      }

      const isValid = await this.notificationsService.verifyWebhookSignature(
        payload,
        signature,
        webhook.secretKey,
        timestampNum,
      );

      if (!isValid) {
        throw new UnauthorizedException('Invalid signature');
      }
    }

    await this.notificationsService.sendWebhookNotification({
      webhookId: webhook.id,
      url: dto.url,
      eventType: dto.eventType,
      payload: dto.payload,
      secretKey: webhook.secretKey,
    });

    return {
      success: true,
      message: 'Webhook notification queued successfully',
    };
  }

  /**
   * POST /api/alerts/webhook/test
   * Test a webhook configuration
   */
  @Post('webhook/test')
  async testWebhook(
    @Body('webhookId') webhookId: number,
  ): Promise<{ success: boolean; message: string; signature?: string }> {
    const webhook = await this.webhookRepo.findOne({
      where: { id: webhookId },
    });

    if (!webhook) {
      throw new BadRequestException('Webhook not found');
    }

    const testPayload = {
      event: 'webhook.test',
      timestamp: new Date().toISOString(),
      data: {
        message: 'This is a test webhook from Minefy',
        webhookId: webhook.id,
      },
    };

    const timestamp = Date.now();
    const body = JSON.stringify(testPayload);
    
    // Generate signature
    const { createHmac } = await import('crypto');
    const signature = createHmac('sha256', webhook.secretKey)
      .update(`${timestamp}.${body}`)
      .digest('hex');

    await this.notificationsService.sendWebhookNotification({
      webhookId: webhook.id,
      url: webhook.url,
      eventType: 'webhook.test',
      payload: testPayload,
      secretKey: webhook.secretKey,
    });

    return {
      success: true,
      message: 'Test webhook queued successfully',
      signature,
    };
  }
}
