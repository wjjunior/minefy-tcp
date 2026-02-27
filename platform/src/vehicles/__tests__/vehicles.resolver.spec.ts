import { Test, TestingModule } from '@nestjs/testing';
import { VehiclesResolver } from '../vehicles.resolver';
import { VehiclesService } from '../vehicles.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Vehicle, VehicleType, VehicleStatus } from '../../entities/vehicle.entity';
import { Operation } from '../../entities/operation.entity';
import { Device, DeviceRegistrationStatus } from '../../entities/device.entity';
import { Telemetry } from '../../entities/telemetry.entity';
import { UserRole } from '../../entities/user.entity';
import { Tenant } from '../../entities/tenant.entity';

// Mock decorators and guards
jest.mock('../../common/rbac/roles.decorator', () => ({
  Roles: () => jest.fn(),
}));

describe('VehiclesResolver', () => {
  let resolver: VehiclesResolver;
  let service: VehiclesService;
  let operationRepo: Repository<Operation>;
  let deviceRepo: Repository<Device>;
  let telemetryRepo: Repository<Telemetry>;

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

  const mockTelemetry: Telemetry = {
    id: '1',
    deviceId: 1,
    recordedAt: new Date(),
    receivedAt: null,
    position: null,
    latitude: -23.5505,
    longitude: -46.6333,
    satellites: null,
    gpsValid: null,
    speed: 60.5,
    direction: null,
    elevation: null,
    hdop: null,
    fuelLevel: null,
    coolantTemp: null,
    engineRpm: null,
    fuelUsed: null,
    mileage: null,
    ecoAccel: null,
    ecoBrake: null,
    ecoCornering: null,
    extendedData: null,
    rawPacket: null,
    device: {} as Device,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VehiclesResolver,
        {
          provide: VehiclesService,
          useValue: {
            findAll: jest.fn().mockResolvedValue([mockVehicle]),
            findOne: jest.fn().mockResolvedValue(mockVehicle),
            create: jest.fn().mockResolvedValue(mockVehicle),
            update: jest.fn().mockResolvedValue(mockVehicle),
            remove: jest.fn().mockResolvedValue(undefined),
            assignDeviceToVehicle: jest.fn().mockResolvedValue(mockVehicle),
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
        {
          provide: getRepositoryToken(Telemetry),
          useValue: {
            findOne: jest.fn().mockResolvedValue(mockTelemetry),
          },
        },
      ],
    }).compile();

    resolver = module.get<VehiclesResolver>(VehiclesResolver);
    service = module.get<VehiclesService>(VehiclesService);
    operationRepo = module.get<Repository<Operation>>(getRepositoryToken(Operation));
    deviceRepo = module.get<Repository<Device>>(getRepositoryToken(Device));
    telemetryRepo = module.get<Repository<Telemetry>>(getRepositoryToken(Telemetry));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('vehicles query', () => {
    it('should return array of vehicles', async () => {
      const result = await resolver.getVehicles(1, undefined);
      expect(result).toEqual([mockVehicle]);
      expect(service.findAll).toHaveBeenCalledWith({ operationId: 1 });
    });

    it('should apply filter', async () => {
      const filter = { status: VehicleStatus.ACTIVE, search: 'ABC' };
      await resolver.getVehicles(1, filter);
      expect(service.findAll).toHaveBeenCalledWith({
        operationId: 1,
        status: VehicleStatus.ACTIVE,
        plate: 'ABC',
      });
    });
  });

  describe('vehicle query', () => {
    it('should return a single vehicle by id', async () => {
      const result = await resolver.getVehicle(1);
      expect(result).toEqual(mockVehicle);
      expect(service.findOne).toHaveBeenCalledWith(1);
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
      const result = await resolver.createVehicle(createInput);
      expect(result).toEqual(mockVehicle);
      expect(service.create).toHaveBeenCalledWith(expect.objectContaining({
        operationId: 1,
        plate: 'XYZ9876',
        model: 'New Model',
        type: VehicleType.CAR,
        status: VehicleStatus.ACTIVE,
      }));
    });
  });

  describe('updateVehicle mutation', () => {
    const updateInput = { plate: 'UPDATED', status: VehicleStatus.MAINTENANCE };

    it('should update and return a vehicle', async () => {
      const result = await resolver.updateVehicle(1, updateInput);
      expect(result).toEqual(mockVehicle);
      expect(service.update).toHaveBeenCalledWith(1, {
        plate: 'UPDATED',
        status: VehicleStatus.MAINTENANCE,
      });
    });
  });

  describe('deleteVehicle mutation', () => {
    it('should delete a vehicle and return true', async () => {
      const result = await resolver.deleteVehicle(1);
      expect(result).toBe(true);
      expect(service.remove).toHaveBeenCalledWith(1);
    });
  });

  describe('assignDeviceToVehicle mutation', () => {
    const assignInput = { vehicleId: 1, deviceId: 2 };

    it('should assign device and return updated vehicle', async () => {
      const result = await resolver.assignDeviceToVehicle(assignInput);
      expect(result).toEqual(mockVehicle);
      expect(service.assignDeviceToVehicle).toHaveBeenCalledWith(1, 2);
    });
  });

  describe('field resolvers', () => {
    describe('operation', () => {
      it('should return operation', async () => {
        const result = await resolver.operation(mockVehicle);
        expect(result).toEqual(mockOperation);
      });

      it('should fetch operation when not loaded', async () => {
        const vehicleWithoutOp = { ...mockVehicle, operation: undefined } as any;
        const result = await resolver.operation(vehicleWithoutOp);
        expect(result).toEqual(mockOperation);
        expect(operationRepo.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      });
    });

    describe('currentDevice', () => {
      it('should return null when no deviceId', async () => {
        const vehicle = { ...mockVehicle, currentDeviceId: null };
        const result = await resolver.currentDevice(vehicle);
        expect(result).toBeNull();
      });

      it('should return device when deviceId exists', async () => {
        const vehicle = { ...mockVehicle, currentDeviceId: 1 };
        const result = await resolver.currentDevice(vehicle);
        expect(result).toEqual(mockDevice);
        expect(deviceRepo.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      });
    });

    describe('latestTelemetry', () => {
      it('should return null when no deviceId', async () => {
        const vehicle = { ...mockVehicle, currentDeviceId: null };
        const result = await resolver.latestTelemetry(vehicle);
        expect(result).toBeNull();
      });

      it('should return latest telemetry', async () => {
        const vehicle = { ...mockVehicle, currentDeviceId: 1 };
        const result = await resolver.latestTelemetry(vehicle);
        expect(result).toEqual(mockTelemetry);
        expect(telemetryRepo.findOne).toHaveBeenCalledWith({
          where: { deviceId: 1 },
          order: { recordedAt: 'DESC' },
        });
      });
    });
  });
});