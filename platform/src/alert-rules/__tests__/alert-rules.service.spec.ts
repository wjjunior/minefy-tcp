import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AlertRulesService } from '../alert-rules.service';
import { AlertRule, AlertRuleType, AlertVehicleScope, AlertRuleStatus } from '../../entities/alert-rule.entity';
import { Operation, OperationStatus, OperationType } from '../../entities/operation.entity';
import { Geofence } from '../../entities/geofence.entity';
import { Vehicle } from '../../entities/vehicle.entity';
import { TenantContext } from '../../common/tenant/tenant.context';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';

describe('AlertRulesService', () => {
  let service: AlertRulesService;
  let alertRuleRepo: Repository<AlertRule>;
  let opRepo: Repository<Operation>;
  let geofenceRepo: Repository<Geofence>;
  let vehicleRepo: Repository<Vehicle>;

  const mockOperation: Operation = {
    id: 1,
    tenantId: 1,
    name: 'Test Operation',
    contractId: null,
    type: OperationType.MINING,
    address: null,
    centerPoint: null,
    area: null,
    timezone: 'America/Sao_Paulo',
    status: OperationStatus.ACTIVE,
    settings: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    tenant: {} as any,
    contract: null,
    users: [],
    vehicles: [],
    geofences: [],
    alertRules: [],
    webhooks: [],
    emailTemplates: [],
  };

  const mockAlertRule: AlertRule = {
    id: 1,
    operationId: 1,
    type: AlertRuleType.SPEED,
    params: { maxSpeed: 80 },
    vehicleScope: AlertVehicleScope.ALL,
    vehicleIds: null,
    channels: ['email', 'push'],
    activeHours: null,
    cooldownMin: 15,
    status: AlertRuleStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
    operation: {
      ...mockOperation,
      tenantId: 1,
    },
    alertEvents: [],
    vehicles: [],
  };

  const mockQueryBuilder = {
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    skip: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getManyAndCount: jest.fn().mockResolvedValue([[mockAlertRule], 1]),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlertRulesService,
        {
          provide: getRepositoryToken(AlertRule),
          useValue: {
            create: jest.fn().mockReturnValue({ ...mockAlertRule }),
            save: jest.fn().mockResolvedValue(mockAlertRule),
            findOne: jest.fn().mockResolvedValue(mockAlertRule),
            createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
          },
        },
        {
          provide: getRepositoryToken(Operation),
          useValue: {
            findOne: jest.fn().mockResolvedValue(mockOperation),
          },
        },
        {
          provide: getRepositoryToken(Geofence),
          useValue: {
            findOne: jest.fn().mockResolvedValue(null),
          },
        },
        {
          provide: getRepositoryToken(Vehicle),
          useValue: {
            findByIds: jest.fn().mockResolvedValue([]),
          },
        },
      ],
    }).compile();

    service = module.get<AlertRulesService>(AlertRulesService);
    alertRuleRepo = module.get<Repository<AlertRule>>(getRepositoryToken(AlertRule));
    opRepo = module.get<Repository<Operation>>(getRepositoryToken(Operation));
    geofenceRepo = module.get<Repository<Geofence>>(getRepositoryToken(Geofence));
    vehicleRepo = module.get<Repository<Vehicle>>(getRepositoryToken(Vehicle));

    // Mock TenantContext
    jest.spyOn(TenantContext, 'isSuperAdmin').mockReturnValue(false);
    jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(1);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createDto = {
      operationId: 1,
      type: AlertRuleType.SPEED,
      params: { maxSpeed: 80 },
      vehicleScope: AlertVehicleScope.ALL,
      channels: ['email', 'push'],
      cooldownMin: 15,
      status: AlertRuleStatus.ACTIVE,
    };

    it('should create an alert rule successfully', async () => {
      const result = await service.create(createDto);
      expect(result).toEqual(mockAlertRule);
      expect(alertRuleRepo.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException when operation does not exist', async () => {
      jest.spyOn(opRepo, 'findOne').mockResolvedValueOnce(null);
      await expect(service.create(createDto)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when operation belongs to different tenant', async () => {
      jest.spyOn(opRepo, 'findOne').mockResolvedValueOnce({
        ...mockOperation,
        tenantId: 2,
      });
      await expect(service.create(createDto)).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for empty channels', async () => {
      await expect(
        service.create({ ...createDto, channels: [] }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for negative cooldown', async () => {
      await expect(
        service.create({ ...createDto, cooldownMin: -1 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should validate geofence exists when type is GEOFENCE', async () => {
      jest.spyOn(geofenceRepo, 'findOne').mockResolvedValueOnce(null);
      await expect(
        service.create({
          ...createDto,
          type: AlertRuleType.GEOFENCE,
          params: { geofenceId: 999 },
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should validate vehicles exist when scope is SPECIFIC', async () => {
      jest.spyOn(vehicleRepo, 'findByIds').mockResolvedValueOnce([]);
      await expect(
        service.create({
          ...createDto,
          vehicleScope: AlertVehicleScope.SPECIFIC,
          vehicleIds: [1, 2],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should allow super admin to create for any tenant', async () => {
      jest.spyOn(TenantContext, 'isSuperAdmin').mockReturnValue(true);
      jest.spyOn(opRepo, 'findOne').mockResolvedValueOnce({
        ...mockOperation,
        tenantId: 999,
      });
      const result = await service.create(createDto);
      expect(result).toEqual(mockAlertRule);
    });
  });

  describe('findAll', () => {
    it('should return paginated alert rules', async () => {
      const result = await service.findAll();
      expect(result.items).toEqual([mockAlertRule]);
      expect(result.total).toBe(1);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(20);
    });

    it('should apply filters', async () => {
      await service.findAll({
        operationId: 1,
        type: AlertRuleType.SPEED,
        status: AlertRuleStatus.ACTIVE,
      });
      expect(mockQueryBuilder.andWhere).toHaveBeenCalledTimes(4); // tenant + 3 filters
    });

    it('should apply pagination', async () => {
      await service.findAll(undefined, { page: 2, limit: 10 });
      expect(mockQueryBuilder.skip).toHaveBeenCalledWith(10);
      expect(mockQueryBuilder.take).toHaveBeenCalledWith(10);
    });
  });

  describe('findOne', () => {
    it('should return an alert rule by id', async () => {
      const result = await service.findOne(1);
      expect(result).toEqual(mockAlertRule);
    });

    it('should throw NotFoundException when alert rule does not exist', async () => {
      jest.spyOn(alertRuleRepo, 'findOne').mockResolvedValueOnce(null);
      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when alert rule belongs to different tenant', async () => {
      jest.spyOn(alertRuleRepo, 'findOne').mockResolvedValueOnce({
        ...mockAlertRule,
        operation: { ...mockOperation, tenantId: 2 },
      } as AlertRule);
      await expect(service.findOne(1)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('update', () => {
    const updateDto = {
      channels: ['email', 'sms'],
      cooldownMin: 30,
    };

    it('should update an alert rule successfully', async () => {
      jest.spyOn(alertRuleRepo, 'save').mockResolvedValueOnce({
        ...mockAlertRule,
        ...updateDto,
      });
      const result = await service.update(1, updateDto);
      expect(result.channels).toEqual(updateDto.channels);
    });

    it('should throw NotFoundException when alert rule does not exist', async () => {
      jest.spyOn(alertRuleRepo, 'findOne').mockResolvedValueOnce(null);
      await expect(service.update(999, updateDto)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for empty channels', async () => {
      await expect(service.update(1, { channels: [] })).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for negative cooldown', async () => {
      await expect(service.update(1, { cooldownMin: -1 })).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should soft delete an alert rule (set status to INACTIVE)', async () => {
      const result = await service.remove(1);
      expect(result).toBe(true);
      expect(alertRuleRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ status: AlertRuleStatus.INACTIVE }),
      );
    });

    it('should throw NotFoundException when alert rule does not exist', async () => {
      jest.spyOn(alertRuleRepo, 'findOne').mockResolvedValueOnce(null);
      await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    });
  });

  describe('toggle', () => {
    it('should activate an alert rule', async () => {
      jest.spyOn(alertRuleRepo, 'save').mockResolvedValueOnce({
        ...mockAlertRule,
        status: AlertRuleStatus.ACTIVE,
      });
      const result = await service.toggle(1, true);
      expect(result.status).toBe(AlertRuleStatus.ACTIVE);
    });

    it('should deactivate an alert rule', async () => {
      jest.spyOn(alertRuleRepo, 'save').mockResolvedValueOnce({
        ...mockAlertRule,
        status: AlertRuleStatus.INACTIVE,
      });
      const result = await service.toggle(1, false);
      expect(result.status).toBe(AlertRuleStatus.INACTIVE);
    });

    it('should throw NotFoundException when alert rule does not exist', async () => {
      jest.spyOn(alertRuleRepo, 'findOne').mockResolvedValueOnce(null);
      await expect(service.toggle(999, true)).rejects.toThrow(NotFoundException);
    });
  });
});
