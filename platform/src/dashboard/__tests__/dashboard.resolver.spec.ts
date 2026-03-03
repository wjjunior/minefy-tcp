import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { DashboardResolver } from '../dashboard.resolver';
import { DashboardService } from '../dashboard.service';
import { OperationsService } from '../../operations/operations.service';
import { RedisPubSubService } from '../../graphql/pubsub/redis-pubsub.service';
import type { FleetOverview } from '../types/fleet-overview.types';
import { OperationType, OperationStatus } from '../../entities/operation.entity';
import type { Operation } from '../../entities/operation.entity';

// Mock the guards
jest.mock('../../operations/guards/permission.guard', () => ({
  ReadPermissionGuard: class ReadPermissionGuard {
    canActivate = jest.fn().mockReturnValue(true);
  },
}));

describe('DashboardResolver', () => {
  let resolver: DashboardResolver;
  let dashboardService: DashboardService;
  let operationsService: OperationsService;

  const mockFleetOverview: FleetOverview = {
    totalVehicles: 10,
    vehiclesOnline: 7,
    vehiclesOffline: 3,
    vehiclesByStatus: { active: 8, maintenance: 1, inactive: 1 },
    totalDevices: 8,
    devicesOnline: 6,
    devicesOffline: 2,
    devicesByStatus: { pending: 1, active: 6, suspended: 1, decommissioned: 0 },
    activeAlerts: 6,
    alertsByStatus: { newCount: 3, seen: 2, acknowledged: 1, resolved: 5 },
    activeGeofences: 4,
    totalKmToday: 450.5,
    averageSpeed: 38.25,
  };

  const mockOperation: Operation = {
    id: 1,
    tenantId: 1,
    contractId: null,
    name: 'Test Operation',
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

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardResolver,
        {
          provide: DashboardService,
          useValue: {
            getFleetOverview: jest.fn().mockResolvedValue(mockFleetOverview),
            getDashboardStats: jest.fn().mockResolvedValue({}),
          },
        },
        {
          provide: OperationsService,
          useValue: {
            findOne: jest.fn().mockResolvedValue(mockOperation),
          },
        },
        {
          provide: RedisPubSubService,
          useValue: {
            getPubSub: jest.fn().mockReturnValue({
              asyncIterableIterator: jest.fn().mockReturnValue({
                [Symbol.asyncIterator]: jest.fn(),
              }),
            }),
          },
        },
      ],
    }).compile();

    resolver = module.get<DashboardResolver>(DashboardResolver);
    dashboardService = module.get<DashboardService>(DashboardService);
    operationsService = module.get<OperationsService>(OperationsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('fleetOverview query', () => {
    it('should return fleet overview for a valid operation', async () => {
      const result = await resolver.getFleetOverview(1);

      expect(result).toEqual(mockFleetOverview);
      expect(operationsService.findOne).toHaveBeenCalledWith(1);
      expect(dashboardService.getFleetOverview).toHaveBeenCalledWith(1);
    });

    it('should validate operation exists before fetching overview', async () => {
      await resolver.getFleetOverview(1);

      const findOneOrder = (operationsService.findOne as jest.Mock).mock.invocationCallOrder[0];
      const getOverviewOrder = (dashboardService.getFleetOverview as jest.Mock).mock.invocationCallOrder[0];
      expect(findOneOrder).toBeLessThan(getOverviewOrder);
    });

    it('should throw NotFoundException when operation does not exist', async () => {
      jest
        .spyOn(operationsService, 'findOne')
        .mockRejectedValueOnce(new NotFoundException('Operation not found'));

      await expect(resolver.getFleetOverview(999)).rejects.toThrow(NotFoundException);
      expect(dashboardService.getFleetOverview).not.toHaveBeenCalled();
    });

    it('should throw ForbiddenException when tenant has no access', async () => {
      jest
        .spyOn(operationsService, 'findOne')
        .mockRejectedValueOnce(new ForbiddenException('Not allowed'));

      await expect(resolver.getFleetOverview(1)).rejects.toThrow(ForbiddenException);
      expect(dashboardService.getFleetOverview).not.toHaveBeenCalled();
    });

    it('should return all KPI fields with correct types', async () => {
      const result = await resolver.getFleetOverview(1);

      expect(typeof result.totalVehicles).toBe('number');
      expect(typeof result.vehiclesOnline).toBe('number');
      expect(typeof result.vehiclesOffline).toBe('number');
      expect(typeof result.vehiclesByStatus).toBe('object');
      expect(typeof result.totalDevices).toBe('number');
      expect(typeof result.devicesOnline).toBe('number');
      expect(typeof result.devicesOffline).toBe('number');
      expect(typeof result.devicesByStatus).toBe('object');
      expect(typeof result.activeAlerts).toBe('number');
      expect(typeof result.alertsByStatus).toBe('object');
      expect(typeof result.activeGeofences).toBe('number');
      expect(typeof result.totalKmToday).toBe('number');
      expect(typeof result.averageSpeed).toBe('number');
    });

    it('should handle different operation IDs', async () => {
      const overviewForOp2 = { ...mockFleetOverview, totalVehicles: 20 };
      jest
        .spyOn(dashboardService, 'getFleetOverview')
        .mockResolvedValueOnce(overviewForOp2);

      const result = await resolver.getFleetOverview(2);

      expect(result.totalVehicles).toBe(20);
      expect(operationsService.findOne).toHaveBeenCalledWith(2);
      expect(dashboardService.getFleetOverview).toHaveBeenCalledWith(2);
    });

    it('should handle zero values in overview', async () => {
      const emptyOverview: FleetOverview = {
        totalVehicles: 0,
        vehiclesOnline: 0,
        vehiclesOffline: 0,
        vehiclesByStatus: { active: 0, maintenance: 0, inactive: 0 },
        totalDevices: 0,
        devicesOnline: 0,
        devicesOffline: 0,
        devicesByStatus: { pending: 0, active: 0, suspended: 0, decommissioned: 0 },
        activeAlerts: 0,
        alertsByStatus: { newCount: 0, seen: 0, acknowledged: 0, resolved: 0 },
        activeGeofences: 0,
        totalKmToday: 0,
        averageSpeed: null,
      };
      jest
        .spyOn(dashboardService, 'getFleetOverview')
        .mockResolvedValueOnce(emptyOverview);

      const result = await resolver.getFleetOverview(1);

      expect(result).toEqual(emptyOverview);
    });
  });
});
