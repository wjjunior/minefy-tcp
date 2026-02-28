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
import { OperationLoader } from '../../graphql/loaders/operation.loader';
import { DeviceLoader } from '../../graphql/loaders/device.loader';
import { TelemetryLoader } from '../../graphql/loaders/telemetry.loader';

// Mock decorators and guards
jest.mock('../../common/rbac/roles.decorator', () => ({
  Roles: () => jest.fn(),
}));

describe('VehiclesResolver', () => {
  let resolver: VehiclesResolver;
  let service: VehiclesService;
  let operationLoader: OperationLoader;
  let deviceLoader: DeviceLoader;
  let telemetryLoader: TelemetryLoader;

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
    operation: null as any,
    currentDevice: null as any,
    alertEvents: [],
  };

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
    tenant: null as any,
    contract: null,
    users: [],
    vehicles: [],
    geofences: [],
    alertRules: [],
  };

  const mockDevice: Device = {
    id: 1,
    tenantId: 1,
    imei: '123456789012345',
    hwVersion: null,
    fwVersion: null,
    deviceId: null,
    registrationStatus: DeviceRegistrationStatus.ACTIVE,
    firstSeen: new Date(),
    lastSeen: new Date(),
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    tenant: null as any,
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
    device: null as any,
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
          provide: OperationLoader,
          useValue: {
            load: jest.fn().mockResolvedValue(mockOperation),
            loadMany: jest.fn().mockResolvedValue([mockOperation]),
          },
        },
        {
          provide: DeviceLoader,
          useValue: {
            load: jest.fn().mockResolvedValue(mockDevice),
            loadMany: jest.fn().mockResolvedValue([mockDevice]),
          },
        },
        {
          provide: TelemetryLoader,
          useValue: {
            load: jest.fn().mockResolvedValue(mockTelemetry),
            loadLatestByDeviceId: jest.fn().mockResolvedValue(mockTelemetry),
          },
        },
      ],
    }).compile();

    resolver = module.get<VehiclesResolver>(VehiclesResolver);
    service = module.get<VehiclesService>(VehiclesService);
    operationLoader = module.get<OperationLoader>(OperationLoader);
    deviceLoader = module.get<DeviceLoader>(DeviceLoader);
    telemetryLoader = module.get<TelemetryLoader>(TelemetryLoader);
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
      it('should return operation using DataLoader', async () => {
        const result = await resolver.operation(mockVehicle);
        expect(result).toEqual(mockOperation);
        expect(operationLoader.load).toHaveBeenCalledWith(1);
      });
    });

    describe('currentDevice', () => {
      it('should return null when no deviceId', async () => {
        const vehicle = { ...mockVehicle, currentDeviceId: null };
        const result = await resolver.currentDevice(vehicle);
        expect(result).toBeNull();
      });

      it('should return device using DataLoader when deviceId exists', async () => {
        const vehicle = { ...mockVehicle, currentDeviceId: 1 };
        const result = await resolver.currentDevice(vehicle);
        expect(result).toEqual(mockDevice);
        expect(deviceLoader.load).toHaveBeenCalledWith(1);
      });
    });

    describe('latestTelemetry', () => {
      it('should return null when no deviceId', async () => {
        const vehicle = { ...mockVehicle, currentDeviceId: null };
        const result = await resolver.latestTelemetry(vehicle);
        expect(result).toBeNull();
      });

      it('should return latest telemetry using DataLoader', async () => {
        const vehicle = { ...mockVehicle, currentDeviceId: 1 };
        const result = await resolver.latestTelemetry(vehicle);
        expect(result).toEqual(mockTelemetry);
        expect(telemetryLoader.loadLatestByDeviceId).toHaveBeenCalledWith(1);
      });
    });
  });
});
