import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { AlertNotificationsController } from '../alert-notifications.controller';
import { AlertNotificationsService } from '../alert-notifications.service';
import { Webhook, WebhookStatus } from '../../entities/webhook.entity';
import { SendEmailDto } from '../dto/send-email.dto';
import { SendWebhookDto } from '../dto/send-webhook.dto';

const mockNotificationsService = () => ({
  sendEmailNotification: jest.fn(),
  sendWebhookNotification: jest.fn(),
  verifyWebhookSignature: jest.fn(),
});

const mockRepository = () => ({
  findOne: jest.fn(),
  findOneOrFail: jest.fn(),
});

const mockConfigService = {
  get: jest.fn(),
};

describe('AlertNotificationsController', () => {
  let controller: AlertNotificationsController;
  let service: jest.Mocked<AlertNotificationsService>;
  let webhookRepo: jest.Mocked<Repository<Webhook>>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AlertNotificationsController],
      providers: [
        {
          provide: AlertNotificationsService,
          useFactory: mockNotificationsService,
        },
        {
          provide: getRepositoryToken(Webhook),
          useFactory: mockRepository,
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    controller = module.get<AlertNotificationsController>(AlertNotificationsController);
    service = module.get(AlertNotificationsService);
    webhookRepo = module.get(getRepositoryToken(Webhook));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('sendEmailAlert', () => {
    it('should queue email notification and return success', async () => {
      const dto: SendEmailDto = {
        alertEventId: '123',
        to: 'test@example.com',
        subject: 'Test Alert',
        htmlContent: '<p>Test</p>',
        operationId: 1,
      };

      service.sendEmailNotification.mockResolvedValue(undefined);

      const result = await controller.sendEmailAlert(dto);

      expect(result).toEqual({
        success: true,
        message: 'Email notification queued successfully',
      });
      expect(service.sendEmailNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          to: dto.to,
          subject: dto.subject,
        }),
      );
    });
  });

  describe('sendWebhook', () => {
    it('should send webhook with valid signature', async () => {
      const dto: SendWebhookDto = {
        webhookId: '1',
        url: 'https://example.com/webhook',
        eventType: 'alert.triggered',
        payload: { test: 'data' },
      };

      const webhook: Webhook = {
        id: 1,
        operationId: 1,
        url: 'https://example.com/webhook',
        secretKey: 'secret123',
        events: ['*'],
        status: WebhookStatus.ACTIVE,
        retryCount: 3,
        failureCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as Webhook;

      webhookRepo.findOne.mockResolvedValue(webhook);
      service.verifyWebhookSignature.mockResolvedValue(true);
      service.sendWebhookNotification.mockResolvedValue(undefined);

      const timestamp = Date.now().toString();
      const signature = 'valid-signature';

      const result = await controller.sendWebhook(dto, signature, timestamp);

      expect(result).toEqual({
        success: true,
        message: 'Webhook notification queued successfully',
      });
    });

    it('should throw BadRequestException when webhook not found', async () => {
      const dto: SendWebhookDto = {
        webhookId: '999',
        url: 'https://example.com/webhook',
        eventType: 'alert.triggered',
        payload: {},
      };

      webhookRepo.findOne.mockResolvedValue(null);

      await expect(controller.sendWebhook(dto, 'sig', '123')).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw UnauthorizedException for invalid signature', async () => {
      const dto: SendWebhookDto = {
        webhookId: '1',
        url: 'https://example.com/webhook',
        eventType: 'alert.triggered',
        payload: {},
      };

      const webhook: Webhook = {
        id: 1,
        secretKey: 'secret123',
      } as Webhook;

      webhookRepo.findOne.mockResolvedValue(webhook);
      service.verifyWebhookSignature.mockResolvedValue(false);

      const timestamp = Date.now().toString();
      const signature = 'invalid-signature';

      await expect(controller.sendWebhook(dto, signature, timestamp)).rejects.toThrow(
        UnauthorizedException,
      );
    });
  });

  describe('testWebhook', () => {
    it('should queue test webhook and return signature', async () => {
      const webhook: Webhook = {
        id: 1,
        operationId: 1,
        url: 'https://example.com/webhook',
        secretKey: 'whsec_test123',
        events: ['*'],
        status: WebhookStatus.ACTIVE,
        retryCount: 3,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as Webhook;

      webhookRepo.findOne.mockResolvedValue(webhook);
      service.sendWebhookNotification.mockResolvedValue(undefined);

      const result = await controller.testWebhook(1);

      expect(result.success).toBe(true);
      expect(result.signature).toBeDefined();
    });

    it('should throw BadRequestException when webhook not found', async () => {
      webhookRepo.findOne.mockResolvedValue(null);

      await expect(controller.testWebhook(999)).rejects.toThrow(BadRequestException);
    });
  });
});
