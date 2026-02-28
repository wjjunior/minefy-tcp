import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { getQueueToken } from '@nestjs/bull';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { AlertEngineService } from '../alert-engine.service';
import {
  AlertRule,
  AlertRuleType,
  AlertRuleStatus,
  AlertVehicleScope,
} from '../../entities/alert-rule.entity';
import { AlertEvent, AlertEventStatus } from '../../entities/alert-event.entity';
import { OFFLINE_ALERT_QUEUE } from '../offline-alert.processor';

// Mock ioredis - factory must be self-contained since jest.mock is hoisted
jest.mock('ioredis', () => {
  const instance = {
    on: jest.fn(),
    subscribe: jest.fn().mockResolvedValue(undefined),
    publish: jest.fn().mockResolvedValue(1),
    get: jest.fn().mockResolvedValue(null),
    setex: jest.fn().mockResolvedValue('OK'),
    exists: jest.fn().mockResolvedValue(0),
    quit: jest.fn().mockResolvedValue('OK'),
  };
  const MockRedis = jest.fn().mockImplementation(() => instance);
  return { __esModule: true, default: MockRedis };
});

describe('AlertEngineService', () => {
  let service: AlertEngineService;
  let alertRuleRepo: { createQueryBuilder: jest.Mock; find: jest.Mock };
  let alertEventRepo: { create: jest.Mock; save: jest.Mock };
  let dataSourceMock: { query: jest.Mock };
  let queueMock: { add: jest.Mock };

  const mockSpeedRule: Partial<AlertRule> = {
    id: 1,
    operationId: 10,
    type: AlertRuleType.SPEED,
    params: { maxSpeed: 80 },
    vehicleScope: AlertVehicleScope.ALL,
    vehicleIds: null,
    channels: ['push'],
    activeHours: null,
    cooldownMin: 15,
    status: AlertRuleStatus.ACTIVE,
  };

  const mockBatteryRule: Partial<AlertRule> = {
    id: 2,
    operationId: 10,
    type: AlertRuleType.BATTERY,
    params: { minVoltage: 11.5 },
    vehicleScope: AlertVehicleScope.SPECIFIC,
    vehicleIds: [100],
    channels: ['email'],
    activeHours: null,
    cooldownMin: 30,
    status: AlertRuleStatus.ACTIVE,
  };

  const mockQueryBuilder = {
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue([mockSpeedRule]),
  };

  beforeEach(async () => {
    alertRuleRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
      find: jest.fn().mockResolvedValue([]),
    };

    alertEventRepo = {
      create: jest.fn().mockImplementation((data) => ({
        id: '1',
        ...data,
      })),
      save: jest.fn().mockImplementation((entity) =>
        Promise.resolve({ ...entity, id: '1' }),
      ),
    };

    dataSourceMock = {
      query: jest.fn().mockResolvedValue([
        { vehicle_id: 100, operation_id: 10 },
      ]),
    };

    queueMock = {
      add: jest.fn().mockResolvedValue({}),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlertEngineService,
        {
          provide: getRepositoryToken(AlertRule),
          useValue: alertRuleRepo,
        },
        {
          provide: getRepositoryToken(AlertEvent),
          useValue: alertEventRepo,
        },
        {
          provide: DataSource,
          useValue: dataSourceMock,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn().mockImplementation((key: string, defaultValue?: unknown) => {
              const config: Record<string, unknown> = {
                REDIS_HOST: 'localhost',
                REDIS_PORT: 6379,
                REDIS_PASSWORD: undefined,
              };
              return config[key] ?? defaultValue;
            }),
          },
        },
        {
          provide: getQueueToken(OFFLINE_ALERT_QUEUE),
          useValue: queueMock,
        },
      ],
    }).compile();

    service = module.get<AlertEngineService>(AlertEngineService);
  });

  describe('processTelemetry', () => {
    it('should process telemetry and evaluate speed rule', async () => {
      // Initialize service (creates Redis connections and evaluators)
      await service.onModuleInit();

      mockQueryBuilder.getMany.mockResolvedValue([mockSpeedRule]);

      await service.processTelemetry({
        device_id: '1',
        timestamp: new Date().toISOString(),
        lat: -23.5,
        lon: -46.6,
        speed: 95, // exceeds maxSpeed: 80
        satellites: 8,
      });

      // Should create alert event because speed > maxSpeed
      expect(alertEventRepo.create).toHaveBeenCalled();
      expect(alertEventRepo.save).toHaveBeenCalled();

      const createCall = alertEventRepo.create.mock.calls[0][0];
      expect(createCall.alertRuleId).toBe(1);
      expect(createCall.vehicleId).toBe(100);
      expect(createCall.triggerValue).toBe('95km/h');
      expect(createCall.status).toBe(AlertEventStatus.NEW);

      await service.onModuleDestroy();
    });

    it('should not trigger when speed is below threshold', async () => {
      await service.onModuleInit();

      mockQueryBuilder.getMany.mockResolvedValue([mockSpeedRule]);

      await service.processTelemetry({
        device_id: '1',
        timestamp: new Date().toISOString(),
        lat: -23.5,
        lon: -46.6,
        speed: 60, // below maxSpeed: 80
        satellites: 8,
      });

      expect(alertEventRepo.create).not.toHaveBeenCalled();
      await service.onModuleDestroy();
    });

    it('should skip vehicle not in scope for SPECIFIC rules', async () => {
      await service.onModuleInit();

      // Vehicle 200 is NOT in the SPECIFIC vehicleIds [100]
      dataSourceMock.query.mockResolvedValue([
        { vehicle_id: 200, operation_id: 10 },
      ]);
      mockQueryBuilder.getMany.mockResolvedValue([mockBatteryRule]);

      await service.processTelemetry({
        device_id: '2',
        timestamp: new Date().toISOString(),
        lat: -23.5,
        lon: -46.6,
        speed: 0,
        satellites: 8,
        battery_voltage: 10.0,
      } as any);

      expect(alertEventRepo.create).not.toHaveBeenCalled();
      await service.onModuleDestroy();
    });

    it('should skip when vehicle is not found', async () => {
      await service.onModuleInit();

      dataSourceMock.query.mockResolvedValue([]);

      await service.processTelemetry({
        device_id: '999',
        timestamp: new Date().toISOString(),
        lat: -23.5,
        lon: -46.6,
        speed: 95,
        satellites: 8,
      });

      expect(alertRuleRepo.createQueryBuilder).not.toHaveBeenCalled();
      await service.onModuleDestroy();
    });
  });

  describe('processGeofenceEvent', () => {
    it('should process geofence entry event', async () => {
      await service.onModuleInit();

      const geofenceRule: Partial<AlertRule> = {
        id: 3,
        operationId: 10,
        type: AlertRuleType.GEOFENCE,
        params: { geofenceIds: [5], triggerOn: 'entry' },
        vehicleScope: AlertVehicleScope.ALL,
        vehicleIds: null,
        channels: ['push'],
        activeHours: null,
        cooldownMin: 15,
        status: AlertRuleStatus.ACTIVE,
      };

      mockQueryBuilder.getMany.mockResolvedValue([geofenceRule]);
      dataSourceMock.query.mockResolvedValue([{ operation_id: 10 }]);

      await service.processGeofenceEvent({
        geofenceId: 5,
        geofenceName: 'Mina Central',
        vehicleId: 100,
        deviceId: 1,
        eventType: 'ENTRY',
        position: { lat: -23.5, lon: -46.6 },
        triggeredAt: new Date().toISOString(),
      });

      expect(alertEventRepo.create).toHaveBeenCalled();
      const createCall = alertEventRepo.create.mock.calls[0][0];
      expect(createCall.alertRuleId).toBe(3);
      expect(createCall.triggerValue).toBe('ENTRY:Mina Central');

      await service.onModuleDestroy();
    });
  });

  describe('isWithinActiveHours', () => {
    it('should return true when no active hours configured', () => {
      const result = service.isWithinActiveHours(null, new Date());
      expect(result).toBe(true);
    });

    it('should return true when within active hours', () => {
      const now = new Date('2026-02-28T10:00:00'); // Saturday
      const activeHours = {
        saturday: { start: '08:00', end: '18:00' },
      };

      const result = service.isWithinActiveHours(activeHours, now);
      expect(result).toBe(true);
    });

    it('should return false when outside active hours', () => {
      const now = new Date('2026-02-28T20:00:00'); // Saturday
      const activeHours = {
        saturday: { start: '08:00', end: '18:00' },
      };

      const result = service.isWithinActiveHours(activeHours, now);
      expect(result).toBe(false);
    });

    it('should return false when day is not configured', () => {
      const now = new Date('2026-02-28T10:00:00'); // Saturday
      const activeHours = {
        monday: { start: '08:00', end: '18:00' },
      };

      const result = service.isWithinActiveHours(activeHours, now);
      expect(result).toBe(false);
    });

    it('should handle midnight-crossing schedules', () => {
      const now = new Date('2026-02-28T23:30:00'); // Saturday
      const activeHours = {
        saturday: { start: '22:00', end: '06:00' },
      };

      const result = service.isWithinActiveHours(activeHours, now);
      expect(result).toBe(true);
    });
  });

  describe('getActiveRules', () => {
    it('should query rules by operation and types', async () => {
      mockQueryBuilder.getMany.mockResolvedValue([mockSpeedRule]);

      const rules = await service.getActiveRules(10, [AlertRuleType.SPEED]);

      expect(alertRuleRepo.createQueryBuilder).toHaveBeenCalledWith('rule');
      expect(mockQueryBuilder.where).toHaveBeenCalled();
      expect(mockQueryBuilder.andWhere).toHaveBeenCalled();
      expect(rules).toEqual([mockSpeedRule]);
    });
  });
});
