import { Test, TestingModule } from '@nestjs/testing';
import { OperationsResolver } from '../operations.resolver';
import { OperationsService } from '../operations.service';
import { Operation, OperationType, OperationStatus } from '../../entities/operation.entity';
import { Vehicle, VehicleType, VehicleStatus } from '../../entities/vehicle.entity';
import { Geofence, GeofenceType, GeofenceTriggerOn, GeofenceStatus } from '../../entities/geofence.entity';
import { AlertRule, AlertRuleType, AlertVehicleScope, AlertRuleStatus } from '../../entities/alert-rule.entity';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VehicleLoader } from '../../graphql/loaders/vehicle.loader';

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
  let vehicleRepo: Repository<Vehicle>;
  let geofenceRepo: Repository<Geofence>;
  let alertRuleRepo: Repository<AlertRule>;
  let module: TestingModule;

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

  const mockVehicle: Vehicle = {
    id: 1,
    operationId: 1,
    plate: 'ABC1234',
    model: 'Test Model',
    year: 2023,
    type: VehicleType.TRUCK,
    color: 'Red',
    chassis: '12345678901234567',
    currentDriverId: null,
    currentDeviceId: null,
    status: VehicleStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
    operation: {} as any,
    currentDevice: null,
    alertEvents: [],
    alertRules: [],
  };

  const mockGeofence: Geofence = {
    id: 1,
    operationId: 1,
    name: 'Test Geofence',
    type: GeofenceType.POLYGON,
    geometry: {
      type: 'Polygon',
      coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
    },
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
    type: AlertRuleType.SPEED,
    params: { maxSpeed: 80 },
    vehicleScope: AlertVehicleScope.ALL,
    vehicleIds: null,
    channels: ['email'],
    activeHours: null,
    cooldownMin: 15,
    status: AlertRuleStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
    operation: {} as any,
    alertEvents: [],
    vehicles: [],
  };

  beforeEach(async () => {
    module = await Test.createTestingModule({
      providers: [
        OperationsResolver,
        {
          provide: OperationsService,
          useValue: {
            findAll: jest.fn().mockResolvedValue([mockOperation]),
            findOne: jest.fn().mockResolvedValue(mockOperation),
            create: jest.fn().mockResolvedValue(mockOperation),
            update: jest.fn().mockResolvedValue({ ...mockOperation, name: 'Updated' }),
            softDelete: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: getRepositoryToken(Vehicle),
          useValue: {
            find: jest.fn().mockResolvedValue([mockVehicle]),
            count: jest.fn().mockResolvedValue(0),
          },
        },
        {
          provide: getRepositoryToken(Geofence),
          useValue: {
            find: jest.fn().mockResolvedValue([mockGeofence]),
          },
        },
        {
          provide: getRepositoryToken(AlertRule),
          useValue: {
            find: jest.fn().mockResolvedValue([mockAlertRule]),
          },
        },
        {
          provide: VehicleLoader,
          useValue: {
            load: jest.fn().mockResolvedValue([]),
            loadMany: jest.fn().mockResolvedValue([]),
            loadByOperationId: jest.fn().mockResolvedValue([]),
          },
        },
      ],
    }).compile();

    resolver = module.get<OperationsResolver>(OperationsResolver);
    service = module.get<OperationsService>(OperationsService);
    vehicleRepo = module.get<Repository<Vehicle>>(getRepositoryToken(Vehicle));
    geofenceRepo = module.get<Repository<Geofence>>(getRepositoryToken(Geofence));
    alertRuleRepo = module.get<Repository<AlertRule>>(getRepositoryToken(AlertRule));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('operations query', () => {
    it('should return array of operations', async () => {
      const result = await resolver.getOperations();
      expect(result).toEqual([mockOperation]);
      expect(service.findAll).toHaveBeenCalledWith({});
    });

    it('should return empty array when no operations exist', async () => {
      jest.spyOn(service, 'findAll').mockResolvedValueOnce([]);
      const result = await resolver.getOperations();
      expect(result).toEqual([]);
    });
  });

  describe('operation query', () => {
    it('should return a single operation by id', async () => {
      const result = await resolver.getOperation(1);
      expect(result).toEqual(mockOperation);
      expect(service.findOne).toHaveBeenCalledWith(1);
    });

    it('should throw NotFoundException when operation not found', async () => {
      jest.spyOn(service, 'findOne').mockRejectedValueOnce(new Error('Operation not found'));
      await expect(resolver.getOperation(999)).rejects.toThrow();
    });
  });

  describe('createOperation mutation', () => {
    const validCreateInput = {
      name: 'New Operation',
      type: OperationType.FACTORY,
      timezone: 'America/Sao_Paulo',
      status: OperationStatus.ACTIVE,
      centerPoint: {
        type: 'Point' as const,
        coordinates: [-46.6333, -23.5505],
      },
      address: 'New Address',
    };

    it('should create and return an operation', async () => {
      const result = await resolver.createOperation(validCreateInput);
      expect(result).toEqual(mockOperation);
      expect(service.create).toHaveBeenCalled();
    });

    it('should reject empty name', async () => {
      const invalidInput = { ...validCreateInput, name: '' };
      await expect(resolver.createOperation(invalidInput)).rejects.toThrow('Name is required and cannot be empty');
    });

    it('should reject whitespace-only name', async () => {
      const invalidInput = { ...validCreateInput, name: '   ' };
      await expect(resolver.createOperation(invalidInput)).rejects.toThrow('Name is required and cannot be empty');
    });

    it('should reject invalid operation type', async () => {
      const invalidInput = { ...validCreateInput, type: 'invalid' as OperationType };
      await expect(resolver.createOperation(invalidInput)).rejects.toThrow('Invalid operation type');
    });

    it('should reject invalid status', async () => {
      const invalidInput = { ...validCreateInput, status: 'invalid' as OperationStatus };
      await expect(resolver.createOperation(invalidInput)).rejects.toThrow('Invalid operation status');
    });

    it('should reject invalid timezone', async () => {
      const invalidInput = { ...validCreateInput, timezone: 'Invalid/Timezone' };
      await expect(resolver.createOperation(invalidInput)).rejects.toThrow('Invalid timezone');
    });

    it('should reject invalid GeoJSON Point (wrong type)', async () => {
      const invalidInput = {
        ...validCreateInput,
        centerPoint: { type: 'Polygon', coordinates: [-46.6333, -23.5505] },
      };
      await expect(resolver.createOperation(invalidInput as any)).rejects.toThrow('Invalid center_point');
    });

    it('should reject invalid GeoJSON Point (coordinates out of range)', async () => {
      const invalidInput = {
        ...validCreateInput,
        centerPoint: { type: 'Point', coordinates: [-200, 95] },
      };
      await expect(resolver.createOperation(invalidInput as any)).rejects.toThrow('Invalid center_point');
    });

    it('should reject invalid GeoJSON Polygon', async () => {
      const invalidInput = {
        ...validCreateInput,
        area: { type: 'Point', coordinates: [-46.6333, -23.5505] },
      };
      await expect(resolver.createOperation(invalidInput as any)).rejects.toThrow('Invalid area');
    });

    it('should accept valid GeoJSON Polygon', async () => {
      const validInput = {
        ...validCreateInput,
        area: {
          type: 'Polygon' as const,
          coordinates: [[[-46.65, -23.56], [-46.62, -23.56], [-46.62, -23.54], [-46.65, -23.54], [-46.65, -23.56]]],
        },
      };
      jest.spyOn(service, 'create').mockResolvedValueOnce({ ...mockOperation, area: validInput.area } as any);
      const result = await resolver.createOperation(validInput);
      expect(result).toBeDefined();
    });

    it('should accept operation without centerPoint and area', async () => {
      const minimalInput = {
        name: 'Minimal Operation',
        type: OperationType.OTHER,
        timezone: 'America/Sao_Paulo',
      };
      jest.spyOn(service, 'create').mockResolvedValueOnce(mockOperation);
      const result = await resolver.createOperation(minimalInput as any);
      expect(result).toEqual(mockOperation);
    });
  });

  describe('updateOperation mutation', () => {
    const validUpdateInput = {
      name: 'Updated Operation',
      timezone: 'America/New_York',
    };

    it('should update and return an operation', async () => {
      const result = await resolver.updateOperation(1, validUpdateInput);
      expect(result.name).toEqual('Updated');
      expect(service.update).toHaveBeenCalledWith(1, expect.any(Object));
    });

    it('should only update provided fields', async () => {
      const partialInput = { name: 'Only Name Updated' };
      await resolver.updateOperation(1, partialInput);
      expect(service.update).toHaveBeenCalledWith(1, { name: 'Only Name Updated' });
    });

    it('should reject empty name update', async () => {
      const invalidInput = { name: '' };
      await expect(resolver.updateOperation(1, invalidInput)).rejects.toThrow('Name cannot be empty');
    });

    it('should reject invalid type update', async () => {
      const invalidInput = { type: 'invalid' as OperationType };
      await expect(resolver.updateOperation(1, invalidInput)).rejects.toThrow('Invalid operation type');
    });

    it('should reject invalid status update', async () => {
      const invalidInput = { status: 'invalid' as OperationStatus };
      await expect(resolver.updateOperation(1, invalidInput)).rejects.toThrow('Invalid operation status');
    });

    it('should reject invalid timezone update', async () => {
      const invalidInput = { timezone: 'Invalid/Timezone' };
      await expect(resolver.updateOperation(1, invalidInput)).rejects.toThrow('Invalid timezone');
    });

    it('should reject invalid GeoJSON Point update', async () => {
      const invalidInput = {
        centerPoint: { type: 'Point', coordinates: [-200, 95] },
      };
      await expect(resolver.updateOperation(1, invalidInput as any)).rejects.toThrow('Invalid center_point');
    });

    it('should reject invalid GeoJSON Polygon update', async () => {
      const invalidInput = {
        area: { type: 'Polygon', coordinates: [] },
      };
      await expect(resolver.updateOperation(1, invalidInput as any)).rejects.toThrow('Invalid area');
    });

    it('should update with valid GeoJSON Point', async () => {
      const validInput = {
        centerPoint: { type: 'Point' as const, coordinates: [-74.006, 40.7128] },
      };
      await resolver.updateOperation(1, validInput);
      expect(service.update).toHaveBeenCalledWith(1, expect.objectContaining({
        centerPoint: validInput.centerPoint,
      }));
    });
  });

  describe('deleteOperation mutation', () => {
    it('should delete an operation and return true', async () => {
      const result = await resolver.deleteOperation(1);
      expect(result).toBe(true);
      expect(service.softDelete).toHaveBeenCalledWith(1);
    });

    it('should log warning when vehicles are linked', async () => {
      const vehicleLoader = module.get<VehicleLoader>(VehicleLoader);
      jest.spyOn(vehicleLoader, 'loadByOperationId').mockResolvedValueOnce([mockVehicle, mockVehicle, mockVehicle]);
      const loggerSpy = jest.spyOn((resolver as any).logger, 'warn');
      
      await resolver.deleteOperation(1);
      
      expect(loggerSpy).toHaveBeenCalledWith('Operation 1 has 3 vehicles linked. Proceeding with soft delete.');
    });

    it('should not log warning when no vehicles are linked', async () => {
      const vehicleLoader = module.get<VehicleLoader>(VehicleLoader);
      jest.spyOn(vehicleLoader, 'loadByOperationId').mockResolvedValueOnce([]);
      const loggerSpy = jest.spyOn((resolver as any).logger, 'warn');
      
      await resolver.deleteOperation(1);
      
      expect(loggerSpy).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when operation not found', async () => {
      jest.spyOn(service, 'softDelete').mockRejectedValueOnce(new Error('Operation not found'));
      await expect(resolver.deleteOperation(999)).rejects.toThrow();
    });
  });

  describe('resolveVehicles field resolver', () => {
    it('should return vehicles for an operation', async () => {
      const vehicleLoader = module.get<VehicleLoader>(VehicleLoader);
      jest.spyOn(vehicleLoader, 'loadByOperationId').mockResolvedValueOnce([mockVehicle]);
      const result = await resolver.resolveVehicles(mockOperation);
      expect(result).toEqual([mockVehicle]);
      expect(vehicleLoader.loadByOperationId).toHaveBeenCalledWith(1);
    });

    it('should return empty array when no vehicles exist', async () => {
      const vehicleLoader = module.get<VehicleLoader>(VehicleLoader);
      jest.spyOn(vehicleLoader, 'loadByOperationId').mockResolvedValueOnce([]);
      const result = await resolver.resolveVehicles(mockOperation);
      expect(result).toEqual([]);
    });
  });

  describe('resolveGeofences field resolver', () => {
    it('should return geofences for an operation', async () => {
      const result = await resolver.resolveGeofences(mockOperation);
      expect(result).toEqual([mockGeofence]);
      expect(geofenceRepo.find).toHaveBeenCalledWith({ where: { operationId: 1 } });
    });

    it('should return empty array when no geofences exist', async () => {
      jest.spyOn(geofenceRepo, 'find').mockResolvedValueOnce([]);
      const result = await resolver.resolveGeofences(mockOperation);
      expect(result).toEqual([]);
    });
  });

  describe('resolveAlertRules field resolver', () => {
    it('should return alert rules for an operation', async () => {
      const result = await resolver.resolveAlertRules(mockOperation);
      expect(result).toEqual([mockAlertRule]);
      expect(alertRuleRepo.find).toHaveBeenCalledWith({ where: { operationId: 1 } });
    });

    it('should return empty array when no alert rules exist', async () => {
      jest.spyOn(alertRuleRepo, 'find').mockResolvedValueOnce([]);
      const result = await resolver.resolveAlertRules(mockOperation);
      expect(result).toEqual([]);
    });
  });

  describe('timezone validation', () => {
    it('should accept valid IANA timezones', async () => {
      const validTimezones = [
        'UTC',
        'America/Sao_Paulo',
        'America/New_York',
        'Europe/London',
        'Asia/Tokyo',
      ];

      for (const tz of validTimezones) {
        const input = {
          name: 'Test',
          type: OperationType.MINING,
          timezone: tz,
        };
        jest.spyOn(service, 'create').mockResolvedValueOnce(mockOperation);
        await expect(resolver.createOperation(input as any)).resolves.toBeDefined();
      }
    });

    it('should reject invalid timezones', async () => {
      const invalidTimezones = [
        'Invalid',
        'Not/A/Real/Timezone',
        'GMT+3',
        'EST',
        '',
      ];

      for (const tz of invalidTimezones) {
        const input = {
          name: 'Test',
          type: OperationType.MINING,
          timezone: tz,
        };
        await expect(resolver.createOperation(input as any)).rejects.toThrow('Invalid timezone');
      }
    });
  });

  describe('GeoJSON validation edge cases', () => {
    it('should reject Point with non-numeric coordinates', async () => {
      const input = {
        name: 'Test',
        type: OperationType.MINING,
        timezone: 'America/Sao_Paulo',
        centerPoint: { type: 'Point', coordinates: ['invalid', 'coords'] },
      };
      await expect(resolver.createOperation(input as any)).rejects.toThrow('Invalid center_point');
    });

    it('should reject Point with wrong number of coordinates', async () => {
      const input = {
        name: 'Test',
        type: OperationType.MINING,
        timezone: 'America/Sao_Paulo',
        centerPoint: { type: 'Point', coordinates: [-46.6333] },
      };
      await expect(resolver.createOperation(input as any)).rejects.toThrow('Invalid center_point');
    });

    it('should reject Polygon with insufficient points', async () => {
      const input = {
        name: 'Test',
        type: OperationType.MINING,
        timezone: 'America/Sao_Paulo',
        area: { type: 'Polygon', coordinates: [[[-46.65, -23.56], [-46.62, -23.56]]] },
      };
      await expect(resolver.createOperation(input as any)).rejects.toThrow('Invalid area');
    });

    it('should reject Polygon with invalid coordinate format', async () => {
      const input = {
        name: 'Test',
        type: OperationType.MINING,
        timezone: 'America/Sao_Paulo',
        area: { type: 'Polygon', coordinates: [[-46.65, -23.56], [-46.62, -23.56]] },
      };
      await expect(resolver.createOperation(input as any)).rejects.toThrow('Invalid area');
    });
  });
});
