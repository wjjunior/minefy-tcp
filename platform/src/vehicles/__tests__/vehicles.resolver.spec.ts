//@ts-nocheck
import { Test, TestingModule } from '@nestjs/testing';
import { VehiclesResolver } from '../vehicles.resolver';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Vehicle, VehicleType, VehicleStatus } from '../../entities/vehicle.entity';
import { Operation } from '../../entities/operation.entity';
import { Device, DeviceRegistrationStatus } from '../../entities/device.entity';
import { UserRole } from '../../entities/user.entity';
import { Tenant } from '../../entities/tenant.entity';

// Mock decorators and guards
jest.mock('../../common/rbac/roles.decorator', () => ({
  Roles: () => jest.fn(),
}));

describe('VehiclesResolver', () => {
  let resolver: VehiclesResolver;
  let vehicleRepo: Repository<Vehicle>;
  let operationRepo: Repository<Operation>;
  let deviceRepo: Repository<Device>;

  const mockOperation: Operation = {
    id: 1,
    tenantId: 1,
    contractId: null,
    name: 'Test Operation',
    type: 'mining' as any,
    address: null,
    centerPoint: null,
    area: null,
    timezone: 'America/Sao_Paulo',
    status: 'active' as any,
    settings: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    tenant: {} as Tenant,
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
    operation: mockOperation,
    currentDevice: null,
    alertEvents: [],
    alertRules: [],
    webhooks: [],
    emailTemplates: [],
  };

  const mockDevice: Device = {
    id: 1,
    tenantId: 1,
    imei: '123456789012345',
    registrationStatus: DeviceRegistrationStatus.ACTIVE,
    firstSeen: new Date(),
    lastSeen: new Date(),
    isActive: true,
    hwVersion: null,
    fwVersion: null,
    deviceId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    tenant: null,
    telemetry: [],
    alertEvents: [],
    connectionLogs: [],
  };

  const createMockQueryBuilder = () => ({
    innerJoin: jest.fn().mockReturnThis(),
    leftJoinAndSelect: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getCount: jest.fn().mockResolvedValue(1),
    getMany: jest.fn().mockResolvedValue([mockVehicle]),
    getOne: jest.fn().mockResolvedValue(mockVehicle),
    expressionMap: { orderBys: {} },
  });

  let mockQueryBuilder: ReturnType<typeof createMockQueryBuilder>;

  beforeEach(async () => {
    mockQueryBuilder = createMockQueryBuilder();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VehiclesResolver,
        {
          provide: getRepositoryToken(Vehicle),
          useValue: {
            createQueryBuilder: jest.fn().mockReturnValue(mockQueryBuilder),
            create: jest.fn().mockReturnValue(mockVehicle),
            save: jest.fn().mockResolvedValue(mockVehicle),
          },
        },
        {
          provide: getRepositoryToken(Operation),
          useValue: {
            findOne: jest.fn().mockResolvedValue(mockOperation),
          },
        },
        {
          provide: getRepositoryToken(Device),
          useValue: {
            findOne: jest.fn().mockResolvedValue(mockDevice),
          },
        },
      ],
    }).compile();

    resolver = module.get<VehiclesResolver>(VehiclesResolver);
    vehicleRepo = module.get<Repository<Vehicle>>(getRepositoryToken(Vehicle));
    operationRepo = module.get<Repository<Operation>>(getRepositoryToken(Operation));
    deviceRepo = module.get<Repository<Device>>(getRepositoryToken(Device));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('vehicles query', () => {
    it('should return vehicle connection', async () => {
      const input = {};
      const caller = { sub: 1, tenantId: 1, role: UserRole.ADMIN, email: 'test@test.com' };
      
      const result = await resolver.getVehicles(input, caller);
      
      expect(result).toHaveProperty('edges');
      expect(result).toHaveProperty('pageInfo');
      expect(Array.isArray(result.edges)).toBe(true);
    });

    it('should apply filter', async () => {
      const input = { filter: { search: 'ABC' } };
      const caller = { sub: 1, tenantId: 1, role: UserRole.ADMIN, email: 'test@test.com' };
      
      const result = await resolver.getVehicles(input, caller);
      
      expect(mockQueryBuilder.andWhere).toHaveBeenCalled();
      expect(result).toHaveProperty('edges');
    });
  });

  describe('vehicle query', () => {
    it('should return a single vehicle by id', async () => {
      const caller = { sub: 1, tenantId: 1, role: UserRole.ADMIN, email: 'test@test.com' };
      const result = await resolver.getVehicle(1, caller);
      
      expect(result).toBeDefined();
      expect(result?.id).toBe(1);
    });

    it('should return null when vehicle not found', async () => {
      mockQueryBuilder.getOne = jest.fn().mockResolvedValue(null);
      const caller = { sub: 1, tenantId: 1, role: UserRole.ADMIN, email: 'test@test.com' };
      
      const result = await resolver.getVehicle(999, caller);
      
      expect(result).toBeNull();
    });
  });

  describe('createVehicle mutation', () => {
    const createInput = {
      operationId: 1,
      plate: 'XYZ9876',
      model: 'New Model',
      type: VehicleType.CAR,
      status: VehicleStatus.ACTIVE,
    };

    it('should create and return a vehicle', async () => {
      const caller = { sub: 1, tenantId: 1, role: UserRole.ADMIN, email: 'test@test.com' };
      const result = await resolver.createVehicle(createInput, caller);
      
      expect(result).toBeDefined();
      expect(vehicleRepo.create).toHaveBeenCalled();
    });
  });

  describe('updateVehicle mutation', () => {
    const updateInput = { plate: 'UPDATED', status: VehicleStatus.MAINTENANCE };

    it('should update and return a vehicle', async () => {
      mockQueryBuilder.getOne = jest.fn().mockResolvedValue({ ...mockVehicle });
      const caller = { sub: 1, tenantId: 1, role: UserRole.ADMIN, email: 'test@test.com' };
      
      const result = await resolver.updateVehicle(1, updateInput, caller);
      
      expect(result).toBeDefined();
      expect(vehicleRepo.save).toHaveBeenCalled();
    });
  });

  describe('deleteVehicle mutation', () => {
    it('should delete a vehicle', async () => {
      mockQueryBuilder.getOne = jest.fn().mockResolvedValue({ ...mockVehicle });
      const caller = { sub: 1, tenantId: 1, role: UserRole.ADMIN, email: 'test@test.com' };
      
      const result = await resolver.deleteVehicle(1, caller);
      
      expect(result).toBeDefined();
      expect(vehicleRepo.save).toHaveBeenCalled();
    });
  });

  describe('field resolvers', () => {
    describe('operation', () => {
      it('should return operation when already loaded', async () => {
        const result = await resolver.operation(mockVehicle);
        expect(result).toEqual(mockOperation);
      });

      it('should fetch operation when not loaded', async () => {
        const vehicleWithoutOp = { ...mockVehicle, operation: undefined } as any;
        const result = await resolver.operation(vehicleWithoutOp);
        expect(result).toEqual(mockOperation);
        expect(operationRepo.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      });

      it('should return null when no operationId', async () => {
        const vehicle = { ...mockVehicle, operationId: null } as any;
        const result = await resolver.operation(vehicle);
        expect(result).toBeNull();
      });
    });

    describe('currentDevice', () => {
      it('should return null when no deviceId', async () => {
        const vehicle = { ...mockVehicle, currentDeviceId: null };
        const result = await resolver.currentDevice(vehicle);
        expect(result).toBeNull();
      });

      it('should return device when already loaded', async () => {
        const vehicle = { ...mockVehicle, currentDeviceId: 1, currentDevice: mockDevice };
        const result = await resolver.currentDevice(vehicle);
        expect(result).toEqual(mockDevice);
      });

      it('should fetch device when not loaded', async () => {
        const vehicle = { ...mockVehicle, currentDeviceId: 1, currentDevice: undefined } as any;
        const result = await resolver.currentDevice(vehicle);
        expect(result).toEqual(mockDevice);
        expect(deviceRepo.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      });
    });
  });
});
