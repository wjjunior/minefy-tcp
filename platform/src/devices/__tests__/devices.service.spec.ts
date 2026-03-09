import { Test, TestingModule } from '@nestjs/testing';
import { DevicesService } from '../devices.service';
import { Device, DeviceRegistrationStatus } from '../../entities/device.entity';
import { Vehicle } from '../../entities/vehicle.entity';
import { Telemetry } from '../../entities/telemetry.entity';
import { UserRole } from '../../entities/user.entity';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConflictException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { JwtPayload } from '../../auth/jwt.strategy';

// Mock TenantContext
jest.mock('../../common/tenant/tenant.context', () => ({
  TenantContext: {
    isSuperAdmin: jest.fn().mockReturnValue(false),
    getTenantId: jest.fn().mockReturnValue(1),
    getRole: jest.fn().mockReturnValue('admin'),
    getUserId: jest.fn().mockReturnValue(1),
    get: jest.fn().mockReturnValue({ tenantId: 1, role: 'admin', userId: 1 }),
    run: jest.fn((store, fn) => fn()),
  },
}));

describe('DevicesService', () => {
  let service: DevicesService;
  let deviceRepo: Repository<Device>;
  let vehicleRepo: Repository<Vehicle>;
  let telemetryRepo: Repository<Telemetry>;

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
        DevicesService,
        {
          provide: getRepositoryToken(Device),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
            create: jest.fn().mockReturnValue(mockDevice),
            save: jest.fn().mockResolvedValue(mockDevice),
            remove: jest.fn().mockResolvedValue(mockDevice),
            createQueryBuilder: jest.fn(() => ({
              andWhere: jest.fn().mockReturnThis(),
              where: jest.fn().mockReturnThis(),
              getMany: jest.fn().mockResolvedValue([mockDevice]),
              getOne: jest.fn().mockResolvedValue(mockDevice),
            })),
          },
        },
        {
          provide: getRepositoryToken(Vehicle),
          useValue: {
            findOne: jest.fn(),
            find: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Telemetry),
          useValue: {
            findOne: jest.fn().mockResolvedValue(null),
            find: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<DevicesService>(DevicesService);
    deviceRepo = module.get<Repository<Device>>(getRepositoryToken(Device));
    vehicleRepo = module.get<Repository<Vehicle>>(getRepositoryToken(Vehicle));
    telemetryRepo = module.get<Repository<Telemetry>>(getRepositoryToken(Telemetry));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('should create a new device', async () => {
      jest.spyOn(deviceRepo, 'findOne').mockResolvedValue(null);
      jest.spyOn(deviceRepo, 'save').mockResolvedValue(mockDevice);

      const input = {
        imei: '123456789012345',
        tenantId: 1,
      };

      const result = await service.create(input, mockCaller);
      expect(result).toEqual(mockDevice);
      expect(deviceRepo.findOne).toHaveBeenCalledWith({ where: { imei: input.imei } });
      expect(deviceRepo.save).toHaveBeenCalled();
    });

    it('should throw ConflictException if IMEI already exists', async () => {
      jest.spyOn(deviceRepo, 'findOne').mockResolvedValue(mockDevice);

      const input = {
        imei: '123456789012345',
      };

      await expect(service.create(input, mockCaller)).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('should return all devices for tenant', async () => {
      const result = await service.findAll(undefined, mockCaller);
      expect(result).toEqual([mockDevice]);
    });

    it('should filter by registration status', async () => {
      const filter = { registrationStatus: DeviceRegistrationStatus.ACTIVE };
      await service.findAll(filter, mockCaller);
      // Query builder methods are mocked, just verify it doesn't throw
    });

    it('should filter by isActive', async () => {
      const filter = { isActive: true };
      await service.findAll(filter, mockCaller);
      // Query builder methods are mocked, just verify it doesn't throw
    });

    it('should filter by search term', async () => {
      const filter = { search: '12345' };
      await service.findAll(filter, mockCaller);
      // Query builder methods are mocked, just verify it doesn't throw
    });
  });

  describe('findOne', () => {
    it('should return a device by id', async () => {
      jest.spyOn(deviceRepo, 'findOne').mockResolvedValue(mockDevice);

      const result = await service.findOne(1);
      expect(result).toEqual(mockDevice);
      expect(deviceRepo.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('should throw NotFoundException if device not found', async () => {
      jest.spyOn(deviceRepo, 'findOne').mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if device belongs to another tenant', async () => {
      const otherTenantDevice = { ...mockDevice, tenantId: 2 };
      jest.spyOn(deviceRepo, 'findOne').mockResolvedValue(otherTenantDevice);

      await expect(service.findOne(1)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('findByVehicle', () => {
    it('should return device associated with vehicle', async () => {
      const mockVehicle = {
        id: 1,
        currentDevice: mockDevice,
      } as Vehicle;

      jest.spyOn(vehicleRepo, 'findOne').mockResolvedValue(mockVehicle);

      const result = await service.findByVehicle(1, mockCaller);
      expect(result).toEqual(mockDevice);
    });

    it('should return null if vehicle has no device', async () => {
      const mockVehicle = {
        id: 1,
        currentDevice: null,
      } as Vehicle;

      jest.spyOn(vehicleRepo, 'findOne').mockResolvedValue(mockVehicle);

      const result = await service.findByVehicle(1, mockCaller);
      expect(result).toBeNull();
    });

    it('should throw NotFoundException if vehicle not found', async () => {
      jest.spyOn(vehicleRepo, 'findOne').mockResolvedValue(null);

      await expect(service.findByVehicle(999, mockCaller)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('should update a device', async () => {
      jest.spyOn(deviceRepo, 'findOne').mockResolvedValue(mockDevice);
      jest.spyOn(deviceRepo, 'save').mockResolvedValue({ ...mockDevice, hwVersion: 2 });

      const input = { hwVersion: 2 };
      const result = await service.update(1, input, mockCaller);
      expect(result.hwVersion).toEqual(2);
    });

    it('should throw NotFoundException if device not found', async () => {
      jest.spyOn(deviceRepo, 'findOne').mockResolvedValue(null);

      await expect(service.update(999, { hwVersion: 2 }, mockCaller)).rejects.toThrow(NotFoundException);
    });

    it('should update multiple fields', async () => {
      jest.spyOn(deviceRepo, 'findOne').mockResolvedValue(mockDevice);
      jest.spyOn(deviceRepo, 'save').mockResolvedValue({
        ...mockDevice,
        hwVersion: 2,
        fwVersion: 2,
        isActive: false,
      });

      const input = {
        hwVersion: 2,
        fwVersion: 2,
        isActive: false,
      };
      const result = await service.update(1, input, mockCaller);
      expect(result.hwVersion).toEqual(2);
      expect(result.fwVersion).toEqual(2);
      expect(result.isActive).toEqual(false);
    });
  });

  describe('delete', () => {
    it('should delete a device and return true', async () => {
      jest.spyOn(deviceRepo, 'findOne').mockResolvedValue(mockDevice);
      jest.spyOn(deviceRepo, 'remove').mockResolvedValue(mockDevice);

      const result = await service.delete(1, mockCaller);
      expect(result).toBe(true);
      expect(deviceRepo.remove).toHaveBeenCalledWith(mockDevice);
    });

    it('should throw NotFoundException if device not found', async () => {
      jest.spyOn(deviceRepo, 'findOne').mockResolvedValue(null);

      await expect(service.delete(999, mockCaller)).rejects.toThrow(NotFoundException);
    });
  });

  describe('getLatestTelemetry', () => {
    it('should return latest telemetry for device', async () => {
      const mockTelemetry = {
        id: '1',
        deviceId: 1,
        recordedAt: new Date(),
        latitude: -23.5,
        longitude: -46.6,
        speed: 60,
      } as Telemetry;

      jest.spyOn(deviceRepo, 'findOne').mockResolvedValue(mockDevice);
      jest.spyOn(telemetryRepo, 'findOne').mockResolvedValue(mockTelemetry);

      const result = await service.getLatestTelemetry(1);
      expect(result).toEqual(mockTelemetry);
    });

    it('should return null if no telemetry found', async () => {
      jest.spyOn(deviceRepo, 'findOne').mockResolvedValue(mockDevice);
      jest.spyOn(telemetryRepo, 'findOne').mockResolvedValue(null);

      const result = await service.getLatestTelemetry(1);
      expect(result).toBeNull();
    });

    it('should throw NotFoundException if device not found', async () => {
      jest.spyOn(deviceRepo, 'findOne').mockResolvedValue(null);

      await expect(service.getLatestTelemetry(999)).rejects.toThrow(NotFoundException);
    });
  });
});
