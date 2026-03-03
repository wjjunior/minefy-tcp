import { Processor, Process, OnQueueFailed, OnQueueCompleted } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { EmailJobData, NotificationJobType } from '../types/notification.types';
import {
  EmailProvider,
  SendGridProvider,
  AwsSesProvider,
  SmtpProvider,
} from '../email-providers.service';
import { AlertEvent } from '../../entities/alert-event.entity';

export const EMAIL_QUEUE = 'email-notifications';

@Processor(EMAIL_QUEUE)
export class EmailProcessor {
  private readonly logger = new Logger(EmailProcessor.name);
  private emailProvider!: EmailProvider;

  constructor(
    @InjectRepository(AlertEvent)
    private readonly alertEventRepo: Repository<AlertEvent>,
    private readonly configService: ConfigService,
  ) {
    this.initEmailProvider();
  }

  private initEmailProvider(): void {
    const provider = this.configService.get<string>('EMAIL_PROVIDER', 'smtp');

    switch (provider.toLowerCase()) {
      case 'sendgrid':
        this.emailProvider = new SendGridProvider(this.configService);
        break;
      case 'ses':
      case 'aws':
        this.emailProvider = new AwsSesProvider(this.configService);
        break;
      case 'smtp':
      default:
        this.emailProvider = new SmtpProvider(this.configService);
        break;
    }

    this.logger.log(`Email provider initialized: ${provider}`);
  }

  @Process(NotificationJobType.EMAIL)
  async handleEmailJob(job: Job<EmailJobData>): Promise<void> {
    const { to, subject, htmlContent, textContent, alertEventId } = job.data;

    this.logger.log(`Processing email job ${job.id} for ${to}`);

    try {
      await this.emailProvider.sendEmail(to, subject, htmlContent, textContent);

      // Update alert event with email sent status
      await this.alertEventRepo.update(
        { id: alertEventId },
        {
          notes: `Email notification sent to ${to} at ${new Date().toISOString()}`,
        },
      );

      this.logger.log(`Email sent successfully to ${to}`);
    } catch (error) {
      this.logger.error(`Failed to send email to ${to}:`, error);
      throw error;
    }
  }

  @OnQueueCompleted()
  onCompleted(job: Job): void {
    this.logger.log(`Email job ${job.id} completed successfully`);
  }

  @OnQueueFailed()
  onFailed(job: Job, error: Error): void {
    this.logger.error(`Email job ${job.id} failed:`, error.message);
  }
}
