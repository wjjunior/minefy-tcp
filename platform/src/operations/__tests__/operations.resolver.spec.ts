import { Test, TestingModule } from '@nestjs/testing';
import { OperationsResolver } from '../operations.resolver';
import { OperationsService } from '../operations.service';
import { Operation, OperationType, OperationStatus } from '../../entities/operation.entity';
import { Vehicle, VehicleType, VehicleStatus } from '../../entities/vehicle.entity';
import { Geofence, GeofenceType, GeofenceTriggerOn, GeofenceStatus } from '../../entities/geofence.entity';
import { AlertRule, AlertRuleStatus, AlertRuleType } from '../../entities/alert-rule.entity';
import { getRepositoryToken } from '@nestjs/typeorm';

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

describe('OperationsResolver', () => {
  let resolver: OperationsResolver;
  let service: OperationsService;
  let vehicleRepo: jest.Mocked<any>;
  let geofenceRepo: jest.Mocked<any>;
  let alertRuleRepo: jest.Mocked<any>;

  const mockOperation: Operation = {
    id: 1,
    tenantId: 1,
    contractId: null,
    name: 'Test Operation',
    type: OperationType.MINING,
    address: 'Test Address',
    centerPoint: {
      type: 'Point',
      coordinates: [-46.6333, -23.5505],
    },
    area: {
      type: 'Polygon',
      coordinates: [[[-46.6333, -23.5505], [-46.6334, -23.5505], [-46.6334, -23.5506], [-46.6333, -23.5506], [-46.6333, -23.5505]]],
    },
    timezone: 'America/Sao_Paulo',
    status: OperationStatus.ACTIVE,
    settings: { autoAlertEnabled: true },
    createdAt: new Date(),
    updatedAt: new Date(),
    tenant: {} as any,
    contract: null,
    users: [],
    vehicles: [],
    geofences: [],
    alertRules: [],
  };

  const mockVehicle: Vehicle = {
    id: 1,
    operationId: 1,
    plate: 'ABC1234',
    model: 'Test Model',
    year: 2023,
    type: VehicleType.TRUCK,
    color: 'Red',
    chassis: '123456789',
    currentDriverId: null,
    currentDeviceId: null,
    status: VehicleStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
    operation: {} as any,
    currentDevice: null,
    alertEvents: [],
  };

  const mockGeofence: Geofence = {
    id: 1,
    operationId: 1,
    name: 'Test Geofence',
    type: GeofenceType.POLYGON,
    geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]] },
    color: '#FF0000',
    triggerOn: GeofenceTriggerOn.BOTH,
    activeHours: null,
    vehicleIds: null,
    status: GeofenceStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
    operation: {} as any,
  };

  const mockAlertRule: AlertRule = {
    id: 1,
    operationId: 1,
    type: AlertRuleType.GEOFENCE,
    params: {},
    vehicleScope: 'all' as any,
    vehicleIds: null,
    channels: ['email'],
    activeHours: null,
    cooldownMin: 15,
    status: AlertRuleStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
    operation: {} as any,
    alertEvents: [],
  };

  beforeEach(async () => {
    vehicleRepo = {
      find: jest.fn().mockResolvedValue([mockVehicle]),
    };

    geofenceRepo = {
      find: jest.fn().mockResolvedValue([mockGeofence]),
    };

    alertRuleRepo = {
      find: jest.fn().mockResolvedValue([mockAlertRule]),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OperationsResolver,
        {
          provide: OperationsService,
          useValue: {
            findAll: jest.fn().mockResolvedValue([mockOperation]),
            findOne: jest.fn().mockResolvedValue(mockOperation),
            create: jest.fn().mockResolvedValue(mockOperation),
            update: jest.fn().mockResolvedValue({ ...mockOperation, name: 'Updated Operation' }),
            remove: jest.fn().mockResolvedValue(true),
          },
        },
        {
          provide: getRepositoryToken(Vehicle),
          useValue: vehicleRepo,
        },
        {
          provide: getRepositoryToken(Geofence),
          useValue: geofenceRepo,
        },
        {
          provide: getRepositoryToken(AlertRule),
          useValue: alertRuleRepo,
        },
      ],
    }).compile();

    resolver = module.get<OperationsResolver>(OperationsResolver);
    service = module.get<OperationsService>(OperationsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('operations query', () => {
    it('should return array of operations for a tenant', async () => {
      const context = { req: { user: { sub: 1, tenantId: 1, role: 'admin', email: 'test@test.com' } } };
      const result = await resolver.getOperations(context);
      expect(result).toEqual([mockOperation]);
      expect(service.findAll).toHaveBeenCalled();
    });

    it('should return empty array when user has no tenant', async () => {
      const context = { req: { user: { sub: 1, tenantId: null, role: 'admin', email: 'test@test.com' } } };
      const result = await resolver.getOperations(context);
      expect(result).toEqual([]);
      expect(service.findAll).not.toHaveBeenCalled();
    });
  });

  describe('operation query', () => {
    it('should return a single operation by id', async () => {
      const result = await resolver.getOperation(1);
      expect(result).toEqual(mockOperation);
      expect(service.findOne).toHaveBeenCalledWith(1);
    });
  });

  describe('createOperation mutation', () => {
    const createInput = {
      name: 'New Operation',
      type: OperationType.FACTORY,
      address: 'New Address',
      timezone: 'America/Sao_Paulo',
      centerPoint: {
        type: 'Point',
        coordinates: [-46.6333, -23.5505],
      },
      area: {
        type: 'Polygon',
        coordinates: [[[-46.6333, -23.5505], [-46.6334, -23.5505], [-46.6334, -23.5506], [-46.6333, -23.5506], [-46.6333, -23.5505]]],
      },
      status: OperationStatus.ACTIVE,
    };

    it('should create and return an operation', async () => {
      const context = { req: { user: { sub: 1, tenantId: 1, role: 'admin', email: 'test@test.com' } } };
      const result = await resolver.createOperation(createInput as any, context);
      expect(result).toEqual(mockOperation);
      expect(service.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'New Operation',
          type: OperationType.FACTORY,
          address: 'New Address',
          timezone: 'America/Sao_Paulo',
        }),
        expect.objectContaining({
          sub: 1,
          tenantId: 1,
          role: 'admin',
          email: 'test@test.com',
          type: 'access',
        })
      );
    });

    it('should handle missing user in context', async () => {
      const context = { req: {} };
      await expect(resolver.createOperation(createInput as any, context)).rejects.toThrow('User not authenticated');
    });
  });

  describe('updateOperation mutation', () => {
    const updateInput = {
      name: 'Updated Operation',
      timezone: 'America/New_York',
    };

    it('should update and return an operation', async () => {
      const result = await resolver.updateOperation(1, updateInput as any);
      expect(result.name).toEqual('Updated Operation');
      expect(service.update).toHaveBeenCalledWith(1, updateInput);
    });

    it('should only include provided fields in update', async () => {
      const partialInput = { name: 'Only Name' };
      await resolver.updateOperation(1, partialInput as any);
      expect(service.update).toHaveBeenCalledWith(1, { name: 'Only Name' });
    });

    it('should handle contractId conversion', async () => {
      const inputWithContract = { contractId: 2 as any };
      await resolver.updateOperation(1, inputWithContract);
      expect(service.update).toHaveBeenCalledWith(1, { contractId: 2 });
    });
  });

  describe('deleteOperation mutation', () => {
    it('should delete an operation and return true', async () => {
      const result = await resolver.deleteOperation(1);
      expect(result).toBe(true);
      expect(service.remove).toHaveBeenCalledWith(1);
    });
  });

  describe('field resolvers', () => {
    describe('vehicles field resolver', () => {
      it('should return vehicles for an operation', async () => {
        const result = await resolver.resolveVehicles(mockOperation);
        expect(result).toEqual([mockVehicle]);
        expect(vehicleRepo.find).toHaveBeenCalledWith({
          where: { operationId: 1 },
          order: { createdAt: 'DESC' },
        });
      });
    });

    describe('geofences field resolver', () => {
      it('should return geofences for an operation', async () => {
        const result = await resolver.resolveGeofences(mockOperation);
        expect(result).toEqual([mockGeofence]);
        expect(geofenceRepo.find).toHaveBeenCalledWith({
          where: { operationId: 1 },
          order: { createdAt: 'DESC' },
        });
      });
    });

    describe('alertRules field resolver', () => {
      it('should return alert rules for an operation', async () => {
        const result = await resolver.resolveAlertRules(mockOperation);
        expect(result).toEqual([mockAlertRule]);
        expect(alertRuleRepo.find).toHaveBeenCalledWith({
          where: { operationId: 1 },
          order: { createdAt: 'DESC' },
        });
      });
    });
  });

  describe('GeoJSON validation in inputs', () => {
    it('should handle Point GeoJSON in create input', async () => {
      const inputWithPoint = {
        name: 'Test',
        type: OperationType.MINING,
        timezone: 'America/Sao_Paulo',
        centerPoint: {
          type: 'Point',
          coordinates: [-46.6333, -23.5505],
        },
      };
      const context = { req: { user: { sub: 1, tenantId: 1, role: 'admin', email: 'test@test.com' } } };
      await resolver.createOperation(inputWithPoint as any, context);
      expect(service.create).toHaveBeenCalledWith(
        expect.objectContaining({
          centerPoint: {
            type: 'Point',
            coordinates: [-46.6333, -23.5505],
          },
        }),
        expect.any(Object)
      );
    });

    it('should handle Polygon GeoJSON in create input', async () => {
      const inputWithPolygon = {
        name: 'Test',
        type: OperationType.MINING,
        timezone: 'America/Sao_Paulo',
        area: {
          type: 'Polygon',
          coordinates: [[[-46.6333, -23.5505], [-46.6334, -23.5505], [-46.6334, -23.5506], [-46.6333, -23.5506], [-46.6333, -23.5505]]],
        },
      };
      const context = { req: { user: { sub: 1, tenantId: 1, role: 'admin', email: 'test@test.com' } } };
      await resolver.createOperation(inputWithPolygon as any, context);
      expect(service.create).toHaveBeenCalledWith(
        expect.objectContaining({
          area: {
            type: 'Polygon',
            coordinates: [[[-46.6333, -23.5505], [-46.6334, -23.5505], [-46.6334, -23.5506], [-46.6333, -23.5506], [-46.6333, -23.5505]]],
          },
        }),
        expect.any(Object)
      );
    });
  });

  describe('timezone validation', () => {
    it('should accept valid IANA timezone', async () => {
      const input = {
        name: 'Test',
        type: OperationType.MINING,
        timezone: 'America/New_York',
      };
      const context = { req: { user: { sub: 1, tenantId: 1, role: 'admin', email: 'test@test.com' } } };
      await resolver.createOperation(input as any, context);
      expect(service.create).toHaveBeenCalledWith(
        expect.objectContaining({ timezone: 'America/New_York' }),
        expect.any(Object)
      );
    });

    it('should accept Europe timezone', async () => {
      const input = {
        name: 'Test',
        type: OperationType.MINING,
        timezone: 'Europe/London',
      };
      const context = { req: { user: { sub: 1, tenantId: 1, role: 'admin', email: 'test@test.com' } } };
      await resolver.createOperation(input as any, context);
      expect(service.create).toHaveBeenCalledWith(
        expect.objectContaining({ timezone: 'Europe/London' }),
        expect.any(Object)
      );
    });
  });
});
