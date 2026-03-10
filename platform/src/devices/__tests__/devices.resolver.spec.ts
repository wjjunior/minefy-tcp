import { Test, TestingModule } from '@nestjs/testing';
import { DevicesResolver } from '../devices.resolver';
import { DevicesService } from '../devices.service';
import { Device, DeviceRegistrationStatus } from '../../entities/device.entity';
import { UserRole } from '../../entities/user.entity';
import { JwtPayload } from '../../auth/jwt.strategy';

// Mock the decorators and guards
jest.mock('../../operations/guards/permission.guard', () => ({
  PermissionGuard: class PermissionGuard {
    canActivate = jest.fn().mockReturnValue(true);
  },
  ReadPermissionGuard: class ReadPermissionGuard {
    canActivate = jest.fn().mockReturnValue(true);
  },
  RequirePermissions: () => jest.fn(),
}));

describe('DevicesResolver', () => {
  let resolver: DevicesResolver;
  let service: DevicesService;

  const mockCaller: JwtPayload = {
    sub: 1,
    email: 'test@example.com',
    role: UserRole.ADMIN,
    tenantId: 1,
    type: 'access',
  };

  const mockDevice: Device = {
    id: 1,
    imei: '123456789012345',
    tenantId: 1,
    hwVersion: 1,
    fwVersion: 1,
    deviceId: 1001,
    registrationStatus: DeviceRegistrationStatus.ACTIVE,
    firstSeen: new Date('2024-01-01'),
    lastSeen: new Date('2024-01-15'),
    isActive: true,
    hasCan: false,
    createdAt: new Date('2024-01-01'),
    updatedAt: new Date('2024-01-15'),
    tenant: {} as any,
    telemetry: [],
    alertEvents: [],
    connectionLogs: [],
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DevicesResolver,
        {
          provide: DevicesService,
          useValue: {
            findAll: jest.fn().mockResolvedValue([mockDevice]),
            findOne: jest.fn().mockResolvedValue(mockDevice),
            findByVehicle: jest.fn().mockResolvedValue(mockDevice),
            create: jest.fn().mockResolvedValue(mockDevice),
            update: jest.fn().mockResolvedValue({ ...mockDevice, imei: '987654321098765' }),
            softDelete: jest.fn().mockResolvedValue(true),
            getLatestTelemetry: jest.fn().mockResolvedValue(null),
          },
        },
        {
          provide: 'VehicleRepository',
          useValue: {
            findOne: jest.fn().mockResolvedValue(null),
          },
        },
        {
          provide: 'TenantRepository',
          useValue: {
            findOne: jest.fn().mockResolvedValue(null),
          },
        },
        {
          provide: 'TelemetryRepository',
          useValue: {
            findOne: jest.fn().mockResolvedValue(null),
          },
        },
      ],
    }).compile();

    resolver = module.get<DevicesResolver>(DevicesResolver);
    service = module.get<DevicesService>(DevicesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('devices query', () => {
    it('should return array of devices', async () => {
      const result = await resolver.getDevices(undefined, mockCaller);
      expect(result).toEqual([mockDevice]);
      expect(service.findAll).toHaveBeenCalled();
    });

    it('should return filtered devices when filter is provided', async () => {
      const filter = { isActive: true };
      await resolver.getDevices(filter as any, mockCaller);
      expect(service.findAll).toHaveBeenCalledWith(filter, mockCaller);
    });
  });

  describe('device query', () => {
    it('should return a single device by id', async () => {
      const result = await resolver.getDevice(1);
      expect(result).toEqual(mockDevice);
      expect(service.findOne).toHaveBeenCalledWith(1);
    });
  });

  describe('deviceByVehicle query', () => {
    it('should return device associated with vehicle', async () => {
      const result = await resolver.getDeviceByVehicle(1, mockCaller);
      expect(result).toEqual(mockDevice);
      expect(service.findByVehicle).toHaveBeenCalledWith(1, mockCaller);
    });
  });

  describe('createDevice mutation', () => {
    const createInput = {
      imei: '123456789012345',
      tenantId: 1,
      hwVersion: 1,
      fwVersion: 1,
      registrationStatus: DeviceRegistrationStatus.ACTIVE,
    };

    it('should create and return a device', async () => {
      const result = await resolver.createDevice(createInput as any, mockCaller);
      expect(result).toEqual(mockDevice);
      expect(service.create).toHaveBeenCalledWith(createInput, mockCaller);
    });
  });

  describe('updateDevice mutation', () => {
    const updateInput = {
      hwVersion: 2,
      fwVersion: 2,
      isActive: false,
    };

    it('should update and return a device', async () => {
      const result = await resolver.updateDevice(1, updateInput as any, mockCaller);
      expect(result.imei).toEqual('987654321098765');
      expect(service.update).toHaveBeenCalledWith(1, updateInput, mockCaller);
    });

    it('should only include provided fields in update', async () => {
      const partialInput = { isActive: false };
      await resolver.updateDevice(1, partialInput as any, mockCaller);
      expect(service.update).toHaveBeenCalledWith(1, partialInput, mockCaller);
    });
  });

  describe('deleteDevice mutation', () => {
    it('should delete a device and return true', async () => {
      const result = await resolver.deleteDevice(1, mockCaller);
      expect(result).toBe(true);
      expect(service.softDelete).toHaveBeenCalledWith(1, mockCaller);
    });
  });

  describe('field resolvers', () => {
    describe('vehicle field resolver', () => {
      it('should return vehicle for a device', async () => {
        const mockLoaders = {
          vehicleByDeviceId: { load: jest.fn().mockResolvedValue(null) },
        };
        const result = await resolver.vehicle(mockDevice as any, mockLoaders as any);
        expect(result).toBeNull(); // Default mock returns null
      });
    });

    describe('tenant field resolver', () => {
      it('should return tenant for a device', async () => {
        const mockLoaders = {
          tenantById: { load: jest.fn().mockResolvedValue(null) },
        };
        const result = await resolver.tenant(mockDevice as any, mockLoaders as any);
        expect(result).toBeNull(); // Default mock returns null
      });
    });

    describe('latestTelemetry field resolver', () => {
      it('should return latest telemetry for a device', async () => {
        const mockLoaders = {
          latestTelemetryByDeviceId: { load: jest.fn().mockResolvedValue(null) },
        };
        const result = await resolver.latestTelemetry(mockDevice as any, mockLoaders as any);
        expect(result).toBeNull(); // Default mock returns null
      });
    });
  });
});
