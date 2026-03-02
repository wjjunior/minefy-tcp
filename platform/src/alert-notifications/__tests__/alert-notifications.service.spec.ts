import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { getQueueToken } from '@nestjs/bull';
import { AlertNotificationsService } from '../alert-notifications.service';
import { Webhook } from '../../entities/webhook.entity';
import { WebhookDelivery, WebhookDeliveryStatus } from '../../entities/webhook-delivery.entity';
import { EmailTemplate } from '../../entities/email-template.entity';
import { AlertEvent } from '../../entities/alert-event.entity';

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

describe('AlertNotificationsService', () => {
  let service: AlertNotificationsService;
  let webhookRepo: jest.Mocked<Repository<Webhook>>;
  let deliveryRepo: jest.Mocked<Repository<WebhookDelivery>>;
  let emailQueue: jest.Mocked<any>;
  let webhookQueue: jest.Mocked<any>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlertNotificationsService,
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
        {
          provide: 'DataSource',
          useValue: {
            query: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<AlertNotificationsService>(AlertNotificationsService);
    webhookRepo = module.get(getRepositoryToken(Webhook));
    deliveryRepo = module.get(getRepositoryToken(WebhookDelivery));
    emailQueue = module.get(getQueueToken('email-notifications'));
    webhookQueue = module.get(getQueueToken('webhook-notifications'));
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
      } as WebhookDelivery);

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

      const { createHmac } = await import('crypto');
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
