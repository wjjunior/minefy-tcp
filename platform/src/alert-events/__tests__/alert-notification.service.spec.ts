import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { AlertNotificationService, alertPubSub } from '../alert-notification.service';
import { AlertEventsService } from '../alert-events.service';

// Mock Redis
const mockRedis = {
  subscribe: jest.fn(),
  on: jest.fn(),
  quit: jest.fn(),
  unsubscribe: jest.fn(),
};

jest.mock('ioredis', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => mockRedis),
}));

describe('AlertNotificationService', () => {
  let service: AlertNotificationService;
  let alertEventsService: jest.Mocked<AlertEventsService>;

  beforeEach(async () => {
    alertEventsService = {
      findOneWithRelations: jest.fn(),
    } as unknown as jest.Mocked<AlertEventsService>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlertNotificationService,
        {
          provide: AlertEventsService,
          useValue: alertEventsService,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue?: any) => {
              const configs: Record<string, any> = {
                REDIS_HOST: 'localhost',
                REDIS_PORT: 6379,
              };
              return configs[key] ?? defaultValue;
            }),
          },
        },
      ],
    }).compile();

    service = module.get<AlertNotificationService>(AlertNotificationService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('onModuleInit', () => {
    it('should subscribe to alert:triggered channel', async () => {
      await service.onModuleInit();
      expect(mockRedis.subscribe).toHaveBeenCalledWith('alert:triggered');
    });
  });

  describe('onModuleDestroy', () => {
    it('should unsubscribe and quit redis', async () => {
      await service.onModuleInit();
      await service.onModuleDestroy();
      expect(mockRedis.unsubscribe).toHaveBeenCalledWith('alert:triggered');
      expect(mockRedis.quit).toHaveBeenCalled();
    });
  });

  describe('isWithinRateLimit', () => {
    it('should allow first request', () => {
      expect(service.isWithinRateLimit('user-1')).toBe(true);
    });

    it('should block requests within rate limit window', () => {
      service.isWithinRateLimit('user-1');
      expect(service.isWithinRateLimit('user-1')).toBe(false);
    });

    it('should allow requests after rate limit window', () => {
      jest.useFakeTimers();
      service.isWithinRateLimit('user-1');
      jest.advanceTimersByTime(1100); // 1.1 seconds
      expect(service.isWithinRateLimit('user-1')).toBe(true);
      jest.useRealTimers();
    });
  });

  describe('cleanupRateLimiter', () => {
    it('should remove old entries', () => {
      jest.useFakeTimers();
      service.isWithinRateLimit('user-1');
      jest.advanceTimersByTime(3000); // 3 seconds
      service.cleanupRateLimiter();
      // After cleanup, the entry should be removed
      expect(service.isWithinRateLimit('user-1')).toBe(true);
      jest.useRealTimers();
    });
  });

  describe('handleAlertTriggered', () => {
    it('should publish alertEventCreated when alert is found', async () => {
      const mockAlert = {
        id: 'alert-1',
        alertRuleId: 1,
        vehicleId: 1,
        deviceId: 1,
        status: 'NEW',
      };

      alertEventsService.findOneWithRelations.mockResolvedValue(mockAlert as any);
      const publishSpy = jest.spyOn(alertPubSub, 'publish').mockResolvedValue(undefined);

      const payload = {
        alertEventId: 'alert-1',
        alertRuleId: 1,
        ruleType: 'SPEED',
        vehicleId: 1,
        deviceId: 1,
        operationId: 1,
        triggerValue: '100',
        triggeredAt: new Date().toISOString(),
        channels: ['WEBSOCKET'],
      };

      // Simulate Redis message
      await service.onModuleInit();
      const messageHandler = mockRedis.on.mock.calls.find(
        (call) => call[0] === 'message'
      )?.[1];

      if (messageHandler) {
        await messageHandler('alert:triggered', JSON.stringify(payload));
      }

      expect(alertEventsService.findOneWithRelations).toHaveBeenCalledWith('alert-1');
      expect(publishSpy).toHaveBeenCalledWith('alertEventCreated', {
        alertEventCreated: mockAlert,
      });

      publishSpy.mockRestore();
    });

    it('should not publish when alert is not found', async () => {
      alertEventsService.findOneWithRelations.mockResolvedValue(null);
      const publishSpy = jest.spyOn(alertPubSub, 'publish').mockResolvedValue(undefined);

      const payload = {
        alertEventId: 'alert-nonexistent',
        alertRuleId: 1,
        ruleType: 'SPEED',
        vehicleId: 1,
        deviceId: 1,
        operationId: 1,
        triggerValue: '100',
        triggeredAt: new Date().toISOString(),
        channels: ['WEBSOCKET'],
      };

      await service.onModuleInit();
      const messageHandler = mockRedis.on.mock.calls.find(
        (call) => call[0] === 'message'
      )?.[1];

      if (messageHandler) {
        await messageHandler('alert:triggered', JSON.stringify(payload));
      }

      expect(publishSpy).not.toHaveBeenCalled();
      publishSpy.mockRestore();
    });
  });
});
