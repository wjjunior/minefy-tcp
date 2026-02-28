import { Test, TestingModule } from '@nestjs/testing';
import { AlertRulesResolver } from '../alert-rules.resolver';
import { AlertRulesService } from '../alert-rules.service';
import { AlertRuleType, AlertVehicleScope, AlertRuleStatus } from '../../entities/alert-rule.entity';

// Mock the decorators and guards
jest.mock('../guards/permission.guard', () => ({
  PermissionGuard: class PermissionGuard {
    canActivate = jest.fn().mockReturnValue(true);
  },
  ReadPermissionGuard: class ReadPermissionGuard {
    canActivate = jest.fn().mockReturnValue(true);
  },
  RequirePermissions: () => jest.fn(),
}));

describe('AlertRulesResolver', () => {
  let resolver: AlertRulesResolver;
  let service: AlertRulesService;

  const mockAlertRule = {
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
    operation: {} as any,
    alertEvents: [],
    vehicles: [],
  };

  const mockPagination = {
    items: [mockAlertRule],
    total: 1,
    page: 1,
    limit: 20,
    hasMore: false,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlertRulesResolver,
        {
          provide: AlertRulesService,
          useValue: {
            findAll: jest.fn().mockResolvedValue(mockPagination),
            findOne: jest.fn().mockResolvedValue(mockAlertRule),
            create: jest.fn().mockResolvedValue(mockAlertRule),
            update: jest.fn().mockResolvedValue({ ...mockAlertRule, cooldownMin: 30 }),
            remove: jest.fn().mockResolvedValue(true),
            toggle: jest.fn().mockResolvedValue({ ...mockAlertRule, status: AlertRuleStatus.INACTIVE }),
          },
        },
      ],
    }).compile();

    resolver = module.get<AlertRulesResolver>(AlertRulesResolver);
    service = module.get<AlertRulesService>(AlertRulesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('alertRules query', () => {
    it('should return paginated alert rules', async () => {
      const result = await resolver.getAlertRules();
      expect(result).toEqual(mockPagination);
      expect(service.findAll).toHaveBeenCalledWith(undefined, undefined);
    });

    it('should pass filter and pagination', async () => {
      const filter = { operationId: 1, type: AlertRuleType.SPEED };
      const pagination = { page: 2, limit: 10 };
      await resolver.getAlertRules(filter as any, pagination);
      expect(service.findAll).toHaveBeenCalledWith(
        { operationId: 1, type: AlertRuleType.SPEED, status: undefined },
        { page: 2, limit: 10 },
      );
    });
  });

  describe('alertRule query', () => {
    it('should return a single alert rule by id', async () => {
      const result = await resolver.getAlertRule(1);
      expect(result).toEqual(mockAlertRule);
      expect(service.findOne).toHaveBeenCalledWith(1);
    });
  });

  describe('createAlertRule mutation', () => {
    const createInput = {
      operationId: 1,
      type: AlertRuleType.SPEED,
      params: { maxSpeed: 80 },
      vehicleScope: AlertVehicleScope.ALL,
      channels: ['email', 'push'],
      cooldownMin: 15,
      status: AlertRuleStatus.ACTIVE,
    };

    it('should create and return an alert rule', async () => {
      const result = await resolver.createAlertRule(createInput as any);
      expect(result).toEqual(mockAlertRule);
      expect(service.create).toHaveBeenCalledWith({
        operationId: 1,
        type: AlertRuleType.SPEED,
        params: { maxSpeed: 80 },
        vehicleScope: AlertVehicleScope.ALL,
        vehicleIds: undefined,
        channels: ['email', 'push'],
        activeHours: undefined,
        cooldownMin: 15,
        status: AlertRuleStatus.ACTIVE,
      });
    });
  });

  describe('updateAlertRule mutation', () => {
    const updateInput = {
      cooldownMin: 30,
      channels: ['email', 'sms'],
    };

    it('should update and return an alert rule', async () => {
      const result = await resolver.updateAlertRule(1, updateInput as any);
      expect(result.cooldownMin).toEqual(30);
      expect(service.update).toHaveBeenCalledWith(1, {
        cooldownMin: 30,
        channels: ['email', 'sms'],
      });
    });

    it('should only include provided fields in update', async () => {
      const partialInput = { cooldownMin: 5 };
      await resolver.updateAlertRule(1, partialInput as any);
      expect(service.update).toHaveBeenCalledWith(1, { cooldownMin: 5 });
    });
  });

  describe('deleteAlertRule mutation', () => {
    it('should soft delete an alert rule and return true', async () => {
      const result = await resolver.deleteAlertRule(1);
      expect(result).toBe(true);
      expect(service.remove).toHaveBeenCalledWith(1);
    });
  });

  describe('toggleAlertRule mutation', () => {
    it('should toggle an alert rule status', async () => {
      const result = await resolver.toggleAlertRule(1, false);
      expect(result.status).toBe(AlertRuleStatus.INACTIVE);
      expect(service.toggle).toHaveBeenCalledWith(1, false);
    });
  });
});
