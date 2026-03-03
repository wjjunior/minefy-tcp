import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { lastValueFrom } from 'rxjs';

export interface EmailProvider {
  sendEmail(to: string, subject: string, htmlContent: string, textContent?: string): Promise<void>;
}

@Injectable()
export class SendGridProvider implements EmailProvider {
  private readonly logger = new Logger(SendGridProvider.name);
  private readonly apiKey: string;
  private readonly fromEmail: string;
  private readonly fromName: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('SENDGRID_API_KEY', '');
    this.fromEmail = this.configService.get<string>('EMAIL_FROM_ADDRESS', 'alerts@minefy.io');
    this.fromName = this.configService.get<string>('EMAIL_FROM_NAME', 'Minefy Alerts');
  }

  async sendEmail(
    to: string,
    subject: string,
    htmlContent: string,
    textContent?: string,
  ): Promise<void> {
    if (!this.apiKey) {
      this.logger.error('SendGrid API key not configured');
      throw new Error('SendGrid API key not configured');
    }

    const payload = {
      personalizations: [
        {
          to: [{ email: to }],
        },
      ],
      from: {
        email: this.fromEmail,
        name: this.fromName,
      },
      subject,
      content: [
        ...(textContent
          ? [{ type: 'text/plain', value: textContent }]
          : []),
        { type: 'text/html', value: htmlContent },
      ],
    };

    const axios = require('axios');
    await axios.post('https://api.sendgrid.com/v3/mail/send', payload, {
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
    });

    this.logger.log(`Email sent via SendGrid to ${to}`);
  }
}

@Injectable()
export class AwsSesProvider implements EmailProvider {
  private readonly logger = new Logger(AwsSesProvider.name);
  private readonly accessKeyId: string;
  private readonly secretAccessKey: string;
  private readonly region: string;
  private readonly fromEmail: string;

  constructor(private readonly configService: ConfigService) {
    this.accessKeyId = this.configService.get<string>('AWS_ACCESS_KEY_ID', '');
    this.secretAccessKey = this.configService.get<string>('AWS_SECRET_ACCESS_KEY', '');
    this.region = this.configService.get<string>('AWS_REGION', 'us-east-1');
    this.fromEmail = this.configService.get<string>('EMAIL_FROM_ADDRESS', 'alerts@minefy.io');
  }

  async sendEmail(
    to: string,
    subject: string,
    htmlContent: string,
    textContent?: string,
  ): Promise<void> {
    if (!this.accessKeyId || !this.secretAccessKey) {
      this.logger.error('AWS credentials not configured');
      throw new Error('AWS credentials not configured');
    }

    // AWS SES v2 API
    const { SESv2Client, SendEmailCommand } = await import('@aws-sdk/client-sesv2');

    const client = new SESv2Client({
      region: this.region,
      credentials: {
        accessKeyId: this.accessKeyId,
        secretAccessKey: this.secretAccessKey,
      },
    });

    const command = new SendEmailCommand({
      FromEmailAddress: this.fromEmail,
      Destination: {
        ToAddresses: [to],
      },
      Content: {
        Simple: {
          Subject: {
            Data: subject,
          },
          Body: {
            ...(textContent && {
              Text: {
                Data: textContent,
              },
            }),
            Html: {
              Data: htmlContent,
            },
          },
        },
      },
    });

    await client.send(command);
    this.logger.log(`Email sent via AWS SES to ${to}`);
  }
}

@Injectable()
export class SmtpProvider implements EmailProvider {
  private readonly logger = new Logger(SmtpProvider.name);
  private transporter: any;

  constructor(private readonly configService: ConfigService) {
    this.initTransporter();
  }

  private async initTransporter(): Promise<void> {
    const nodemailer = await import('nodemailer');
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST', 'localhost'),
      port: this.configService.get<number>('SMTP_PORT', 587),
      secure: this.configService.get<boolean>('SMTP_SECURE', false),
      auth: {
        user: this.configService.get<string>('SMTP_USER', ''),
        pass: this.configService.get<string>('SMTP_PASS', ''),
      },
    });
  }

  async sendEmail(
    to: string,
    subject: string,
    htmlContent: string,
    textContent?: string,
  ): Promise<void> {
    const fromEmail = this.configService.get<string>('EMAIL_FROM_ADDRESS', 'alerts@minefy.io');
    const fromName = this.configService.get<string>('EMAIL_FROM_NAME', 'Minefy Alerts');

    await this.transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to,
      subject,
      text: textContent,
      html: htmlContent,
    });

    this.logger.log(`Email sent via SMTP to ${to}`);
  }
}
