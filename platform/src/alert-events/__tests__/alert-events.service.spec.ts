import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { AlertEventsService } from '../alert-events.service';
import { AlertEvent, AlertEventStatus } from '../../entities/alert-event.entity';
import { AlertRule } from '../../entities/alert-rule.entity';
import { Operation } from '../../entities/operation.entity';
import { TenantContext } from '../../common/tenant/tenant.context';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';

describe('AlertEventsService', () => {
  let service: AlertEventsService;
  let alertEventRepo: jest.Mocked<Repository<AlertEvent>>;
  let alertRuleRepo: jest.Mocked<Repository<AlertRule>>;
  let operationRepo: jest.Mocked<Repository<Operation>>;

  const mockAlertEvent: AlertEvent = {
    id: '1',
    alertRuleId: 1,
    vehicleId: 1,
    deviceId: 1,
    position: { type: 'Point', coordinates: [0, 0] },
    triggeredAt: new Date(),
    triggerValue: 'speed: 120',
    status: AlertEventStatus.NEW,
    resolvedBy: null,
    resolvedAt: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    alertRule: { id: 1, operation: { tenantId: 1 } } as any,
    vehicle: {} as any,
    device: {} as any,
    resolvedByUser: null,
  };

  const createMockQueryBuilder = () => {
    const queryBuilder = {
      leftJoinAndSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getManyAndCount: jest.fn().mockResolvedValue([[mockAlertEvent], 1]),
    } as unknown as SelectQueryBuilder<AlertEvent>;
    return queryBuilder;
  };

  const mockAlertEventRepo = {
    createQueryBuilder: jest.fn().mockReturnValue(createMockQueryBuilder()),
    findOne: jest.fn(),
    save: jest.fn(),
  };

  const mockAlertRuleRepo = {
    findOne: jest.fn(),
  };

  const mockOperationRepo = {
    findOne: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlertEventsService,
        {
          provide: getRepositoryToken(AlertEvent),
          useValue: mockAlertEventRepo,
        },
        {
          provide: getRepositoryToken(AlertRule),
          useValue: mockAlertRuleRepo,
        },
        {
          provide: getRepositoryToken(Operation),
          useValue: mockOperationRepo,
        },
      ],
    }).compile();

    service = module.get<AlertEventsService>(AlertEventsService);
    alertEventRepo = module.get(getRepositoryToken(AlertEvent));
    alertRuleRepo = module.get(getRepositoryToken(AlertRule));
    operationRepo = module.get(getRepositoryToken(Operation));

    // Reset TenantContext mock
    jest.spyOn(TenantContext, 'isSuperAdmin').mockReturnValue(false);
    jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(1);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('findAll', () => {
    it('should return paginated alert events', async () => {
      const result = await service.findAll();

      expect(alertEventRepo.createQueryBuilder).toHaveBeenCalledWith('alertEvent');
      expect(result.items).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(50);
      expect(result.hasMore).toBe(false);
    });

    it('should apply operationId filter', async () => {
      const queryBuilder = createMockQueryBuilder();
      alertEventRepo.createQueryBuilder.mockReturnValue(queryBuilder);

      await service.findAll({ operationId: 1 });

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'alertRule.operation_id = :operationId',
        { operationId: 1 },
      );
    });

    it('should apply vehicleId filter', async () => {
      const queryBuilder = createMockQueryBuilder();
      alertEventRepo.createQueryBuilder.mockReturnValue(queryBuilder);

      await service.findAll({ vehicleId: 2 });

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'alertEvent.vehicle_id = :vehicleId',
        { vehicleId: 2 },
      );
    });

    it('should apply alertRuleId filter', async () => {
      const queryBuilder = createMockQueryBuilder();
      alertEventRepo.createQueryBuilder.mockReturnValue(queryBuilder);

      await service.findAll({ alertRuleId: 3 });

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'alertEvent.alert_rule_id = :alertRuleId',
        { alertRuleId: 3 },
      );
    });

    it('should apply status filter', async () => {
      const queryBuilder = createMockQueryBuilder();
      alertEventRepo.createQueryBuilder.mockReturnValue(queryBuilder);

      await service.findAll({ status: AlertEventStatus.NEW });

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'alertEvent.status = :status',
        { status: AlertEventStatus.NEW },
      );
    });

    it('should apply date range filter', async () => {
      const queryBuilder = createMockQueryBuilder();
      alertEventRepo.createQueryBuilder.mockReturnValue(queryBuilder);

      const fromDate = new Date('2025-01-01');
      const toDate = new Date('2025-12-31');

      await service.findAll({ fromDate, toDate });

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'alertEvent.triggered_at BETWEEN :fromDate AND :toDate',
        { fromDate, toDate },
      );
    });

    it('should apply pagination', async () => {
      const queryBuilder = createMockQueryBuilder();
      alertEventRepo.createQueryBuilder.mockReturnValue(queryBuilder);

      await service.findAll({}, { page: 2, limit: 25 });

      expect(queryBuilder.skip).toHaveBeenCalledWith(25);
      expect(queryBuilder.take).toHaveBeenCalledWith(25);
    });

    it('should apply multi-tenant filter for non-super-admin', async () => {
      const queryBuilder = createMockQueryBuilder();
      alertEventRepo.createQueryBuilder.mockReturnValue(queryBuilder);

      jest.spyOn(TenantContext, 'isSuperAdmin').mockReturnValue(false);
      jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(1);

      await service.findAll();

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'operation.tenant_id = :tenantId',
        { tenantId: 1 },
      );
    });

    it('should not apply tenant filter for super admin', async () => {
      const queryBuilder = createMockQueryBuilder();
      alertEventRepo.createQueryBuilder.mockReturnValue(queryBuilder);

      jest.spyOn(TenantContext, 'isSuperAdmin').mockReturnValue(true);

      await service.findAll();

      expect(queryBuilder.andWhere).not.toHaveBeenCalledWith(
        'operation.tenant_id = :tenantId',
        expect.anything(),
      );
    });
  });

  describe('findOne', () => {
    it('should return an alert event by ID', async () => {
      alertEventRepo.findOne.mockResolvedValue(mockAlertEvent);

      const result = await service.findOne('1');

      expect(alertEventRepo.findOne).toHaveBeenCalledWith({
        where: { id: '1' },
        relations: ['alertRule', 'alertRule.operation', 'vehicle', 'device', 'resolvedByUser'],
      });
      expect(result).toEqual(mockAlertEvent);
    });

    it('should throw NotFoundException when alert event not found', async () => {
      alertEventRepo.findOne.mockResolvedValue(null);

      await expect(service.findOne('999')).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException for tenant mismatch', async () => {
      const alertEventWithDifferentTenant = {
        ...mockAlertEvent,
        alertRule: { operation: { tenantId: 999 } },
      };
      alertEventRepo.findOne.mockResolvedValue(alertEventWithDifferentTenant as AlertEvent);

      jest.spyOn(TenantContext, 'isSuperAdmin').mockReturnValue(false);
      jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(1);

      await expect(service.findOne('1')).rejects.toThrow(ForbiddenException);
    });
  });

  describe('findByVehicle', () => {
    it('should return alert events for a vehicle', async () => {
      const result = await service.findByVehicle(1);

      expect(alertEventRepo.createQueryBuilder).toHaveBeenCalledWith('alertEvent');
      expect(result.items).toHaveLength(1);
    });

    it('should apply tenant filter', async () => {
      const queryBuilder = createMockQueryBuilder();
      alertEventRepo.createQueryBuilder.mockReturnValue(queryBuilder);

      await service.findByVehicle(1);

      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        'operation.tenant_id = :tenantId',
        { tenantId: 1 },
      );
    });
  });

  describe('findByAlertRule', () => {
    it('should return alert events for an alert rule', async () => {
      alertRuleRepo.findOne.mockResolvedValue({
        id: 1,
        operation: { tenantId: 1 },
      } as AlertRule);

      const result = await service.findByAlertRule(1);

      expect(alertRuleRepo.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: ['operation'],
      });
      expect(result.items).toHaveLength(1);
    });

    it('should throw NotFoundException when alert rule not found', async () => {
      alertRuleRepo.findOne.mockResolvedValue(null);

      await expect(service.findByAlertRule(999)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException for tenant mismatch', async () => {
      alertRuleRepo.findOne.mockResolvedValue({
        id: 1,
        operation: { tenantId: 999 },
      } as AlertRule);

      jest.spyOn(TenantContext, 'isSuperAdmin').mockReturnValue(false);
      jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(1);

      await expect(service.findByAlertRule(1)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('acknowledge', () => {
    it('should acknowledge a new alert event', async () => {
      alertEventRepo.findOne.mockResolvedValue(mockAlertEvent);
      alertEventRepo.save.mockResolvedValue({
        ...mockAlertEvent,
        status: AlertEventStatus.ACKNOWLEDGED,
        resolvedBy: 1,
        resolvedAt: new Date(),
      });

      const result = await service.acknowledge({ id: '1', userId: 1 });

      expect(alertEventRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: AlertEventStatus.ACKNOWLEDGED,
          resolvedBy: 1,
        }),
      );
      expect(result.status).toBe(AlertEventStatus.ACKNOWLEDGED);
    });

    it('should acknowledge with a note', async () => {
      const newAlertEvent = { ...mockAlertEvent, status: AlertEventStatus.NEW };
      alertEventRepo.findOne.mockResolvedValue(newAlertEvent);
      alertEventRepo.save.mockImplementation((entity) => Promise.resolve(entity as AlertEvent));

      await service.acknowledge({ id: '1', userId: 1, note: 'Acknowledged by operator' });

      expect(alertEventRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          notes: 'Acknowledged by operator',
        }),
      );
    });

    it('should throw NotFoundException when alert event not found', async () => {
      alertEventRepo.findOne.mockResolvedValue(null);

      await expect(service.acknowledge({ id: '999', userId: 1 })).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when already acknowledged', async () => {
      alertEventRepo.findOne.mockResolvedValue({
        ...mockAlertEvent,
        status: AlertEventStatus.ACKNOWLEDGED,
      });

      await expect(service.acknowledge({ id: '1', userId: 1 })).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when already resolved', async () => {
      alertEventRepo.findOne.mockResolvedValue({
        ...mockAlertEvent,
        status: AlertEventStatus.RESOLVED,
      });

      await expect(service.acknowledge({ id: '1', userId: 1 })).rejects.toThrow(BadRequestException);
    });
  });

  describe('resolve', () => {
    it('should resolve a new alert event', async () => {
      alertEventRepo.findOne.mockResolvedValue(mockAlertEvent);
      alertEventRepo.save.mockResolvedValue({
        ...mockAlertEvent,
        status: AlertEventStatus.RESOLVED,
        resolvedBy: 1,
        resolvedAt: new Date(),
      });

      const result = await service.resolve({ id: '1', userId: 1 });

      expect(alertEventRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: AlertEventStatus.RESOLVED,
          resolvedBy: 1,
        }),
      );
      expect(result.status).toBe(AlertEventStatus.RESOLVED);
    });

    it('should resolve an acknowledged alert event', async () => {
      alertEventRepo.findOne.mockResolvedValue({
        ...mockAlertEvent,
        status: AlertEventStatus.ACKNOWLEDGED,
      });
      alertEventRepo.save.mockImplementation((entity) => Promise.resolve(entity as AlertEvent));

      await service.resolve({ id: '1', userId: 1 });

      expect(alertEventRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({
          status: AlertEventStatus.RESOLVED,
        }),
      );
    });

    it('should throw BadRequestException when already resolved', async () => {
      alertEventRepo.findOne.mockResolvedValue({
        ...mockAlertEvent,
        status: AlertEventStatus.RESOLVED,
      });

      await expect(service.resolve({ id: '1', userId: 1 })).rejects.toThrow(BadRequestException);
    });
  });

  describe('bulkAcknowledge', () => {
    it('should acknowledge multiple alert events', async () => {
      const alertEvent1 = { ...mockAlertEvent, id: '1', status: AlertEventStatus.NEW };
      const alertEvent2 = { ...mockAlertEvent, id: '2', status: AlertEventStatus.NEW };
      alertEventRepo.findOne
        .mockResolvedValueOnce(alertEvent1)
        .mockResolvedValueOnce(alertEvent2);
      alertEventRepo.save
        .mockImplementation((entity) => Promise.resolve(entity as AlertEvent));

      const result = await service.bulkAcknowledge({ ids: ['1', '2'], userId: 1 });

      expect(result).toHaveLength(2);
      expect(alertEventRepo.save).toHaveBeenCalledTimes(2);
    });

    it('should handle partial failures', async () => {
      const newAlertEvent = { ...mockAlertEvent, status: AlertEventStatus.NEW };
      alertEventRepo.findOne
        .mockResolvedValueOnce(newAlertEvent)
        .mockResolvedValueOnce(null);
      alertEventRepo.save.mockImplementation((entity) => Promise.resolve(entity as AlertEvent));

      const result = await service.bulkAcknowledge({ ids: ['1', '2'], userId: 1 });

      expect(result).toHaveLength(1);
    });

    it('should throw BadRequestException when all acknowledgements fail', async () => {
      alertEventRepo.findOne.mockResolvedValue(null);

      await expect(
        service.bulkAcknowledge({ ids: ['1', '2'], userId: 1 }),
      ).rejects.toThrow(BadRequestException);
    });
  });
});
