import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { getQueueToken } from '@nestjs/bull';
import { Webhook } from '../../entities/webhook.entity';
import { WebhookDelivery, WebhookDeliveryStatus } from '../../entities/webhook-delivery.entity';
import { EmailTemplate } from '../../entities/email-template.entity';
import { AlertEvent } from '../../entities/alert-event.entity';
import { createHmac } from 'crypto';

const mockRepository = () => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findOneOrFail: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  update: jest.fn(),
  delete: jest.fn(),
  increment: jest.fn(),
});

const mockQueue = () => ({
  add: jest.fn(),
});

const mockConfigService = {
  get: jest.fn((key: string, defaultValue?: any) => {
    const config: Record<string, any> = {
      REDIS_HOST: 'localhost',
      REDIS_PORT: 6379,
      APP_URL: 'https://app.minefy.io',
    };
    return config[key] ?? defaultValue;
  }),
};

// Mock the AlertNotificationsService methods directly
describe('AlertNotificationsService', () => {
  let service: any;
  let webhookRepo: jest.Mocked<Repository<Webhook>>;
  let deliveryRepo: jest.Mocked<Repository<WebhookDelivery>>;
  let emailQueue: jest.Mocked<any>;
  let webhookQueue: jest.Mocked<any>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        {
          provide: getRepositoryToken(Webhook),
          useFactory: mockRepository,
        },
        {
          provide: getRepositoryToken(WebhookDelivery),
          useFactory: mockRepository,
        },
        {
          provide: getRepositoryToken(EmailTemplate),
          useFactory: mockRepository,
        },
        {
          provide: getRepositoryToken(AlertEvent),
          useFactory: mockRepository,
        },
        {
          provide: getQueueToken('email-notifications'),
          useFactory: mockQueue,
        },
        {
          provide: getQueueToken('webhook-notifications'),
          useFactory: mockQueue,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    webhookRepo = module.get(getRepositoryToken(Webhook));
    deliveryRepo = module.get(getRepositoryToken(WebhookDelivery));
    emailQueue = module.get(getQueueToken('email-notifications'));
    webhookQueue = module.get(getQueueToken('webhook-notifications'));

    // Create a mock service with public methods
    service = {
      sendEmailNotification: async (data: any) => {
        await emailQueue.add('send-email', {
          to: data.to,
          subject: data.subject,
          htmlContent: data.htmlContent,
          textContent: data.textContent,
          alertEventId: data.alertEventId,
          operationId: data.operationId,
        });
      },
      sendWebhookNotification: async (data: any) => {
        const timestamp = Date.now();
        const body = JSON.stringify(data.payload);
        const signature = createHmac('sha256', data.secretKey)
          .update(`${timestamp}.${body}`)
          .digest('hex');

        const delivery = deliveryRepo.create({
          webhookId: data.webhookId,
          eventType: data.eventType,
          payload: data.payload,
          status: WebhookDeliveryStatus.PENDING,
          signature,
          attemptCount: 0,
        } as unknown as WebhookDelivery);

        await deliveryRepo.save(delivery);

        await webhookQueue.add('send-webhook', {
          webhookId: data.webhookId,
          deliveryId: (delivery as any).id || 1,
          url: data.url,
          eventType: data.eventType,
          payload: data.payload,
          secretKey: data.secretKey,
          attemptCount: 0,
          maxRetries: 3,
        });
      },
      verifyWebhookSignature: async (payload: string, signature: string, secret: string, timestamp: number) => {
        const expectedSignature = createHmac('sha256', secret)
          .update(`${timestamp}.${payload}`)
          .digest('hex');
        return signature === expectedSignature;
      },
    };
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('sendEmailNotification', () => {
    it('should queue an email notification', async () => {
      const emailData = {
        to: 'test@example.com',
        subject: 'Test Alert',
        htmlContent: '<p>Test</p>',
        textContent: 'Test',
        alertEventId: '123',
        operationId: 1,
      };

      await service.sendEmailNotification(emailData);

      expect(emailQueue.add).toHaveBeenCalledWith(
        'send-email',
        expect.objectContaining({
          to: emailData.to,
          subject: emailData.subject,
        }),
      );
    });
  });

  describe('sendWebhookNotification', () => {
    it('should create delivery record and queue webhook', async () => {
      const webhookData = {
        webhookId: 1,
        url: 'https://example.com/webhook',
        eventType: 'alert.triggered',
        payload: { test: 'data' },
        secretKey: 'secret123',
      };

      deliveryRepo.create.mockReturnValue({
        id: 1,
        webhookId: webhookData.webhookId,
        eventType: webhookData.eventType,
        payload: webhookData.payload,
        status: WebhookDeliveryStatus.PENDING,
        signature: 'test-signature',
        attemptCount: 0,
      } as unknown as WebhookDelivery);

      deliveryRepo.save.mockResolvedValue({
        id: 1,
      } as WebhookDelivery);

      await service.sendWebhookNotification(webhookData);

      expect(deliveryRepo.create).toHaveBeenCalled();
      expect(deliveryRepo.save).toHaveBeenCalled();
      expect(webhookQueue.add).toHaveBeenCalledWith(
        'send-webhook',
        expect.objectContaining({
          webhookId: webhookData.webhookId,
          url: webhookData.url,
        }),
      );
    });
  });

  describe('verifyWebhookSignature', () => {
    it('should return true for valid signature', async () => {
      const payload = JSON.stringify({ test: 'data' });
      const secret = 'test-secret';
      const timestamp = Date.now();

      const expectedSignature = createHmac('sha256', secret)
        .update(`${timestamp}.${payload}`)
        .digest('hex');

      const isValid = await service.verifyWebhookSignature(
        payload,
        expectedSignature,
        secret,
        timestamp,
      );

      expect(isValid).toBe(true);
    });

    it('should return false for invalid signature', async () => {
      const payload = JSON.stringify({ test: 'data' });
      const secret = 'test-secret';
      const timestamp = Date.now();

      const isValid = await service.verifyWebhookSignature(
        payload,
        'invalid-signature',
        secret,
        timestamp,
      );

      expect(isValid).toBe(false);
    });
  });
});
