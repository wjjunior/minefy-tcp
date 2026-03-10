import { Test, TestingModule } from '@nestjs/testing';
import { AdminService } from '../admin.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { User, UserRole, UserStatus } from '../../entities/user.entity';
import { Tenant, TenantStatus } from '../../entities/tenant.entity';
import { Operation, OperationStatus } from '../../entities/operation.entity';
import { Vehicle, VehicleStatus } from '../../entities/vehicle.entity';
import { Device, DeviceRegistrationStatus } from '../../entities/device.entity';
import { TenantContext } from '../../common/tenant/tenant.context';
import { ForbiddenException, NotFoundException } from '@nestjs/common';

// Mock TenantContext
jest.mock('../../common/tenant/tenant.context', () => ({
  TenantContext: {
    isSuperAdmin: jest.fn(),
    getTenantId: jest.fn(),
    getRole: jest.fn(),
  },
}));

describe('AdminService', () => {
  let service: AdminService;

  const mockRepos = {
    user: { find: jest.fn(), findOne: jest.fn(), create: jest.fn(), save: jest.fn(), remove: jest.fn() },
    tenant: { find: jest.fn(), findOne: jest.fn(), create: jest.fn(), save: jest.fn(), remove: jest.fn() },
    operation: { find: jest.fn(), findOne: jest.fn(), create: jest.fn(), save: jest.fn(), remove: jest.fn() },
    vehicle: { find: jest.fn(), findOne: jest.fn(), create: jest.fn(), save: jest.fn(), remove: jest.fn() },
    device: { find: jest.fn(), findOne: jest.fn(), create: jest.fn(), save: jest.fn(), remove: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: getRepositoryToken(User), useValue: mockRepos.user },
        { provide: getRepositoryToken(Tenant), useValue: mockRepos.tenant },
        { provide: getRepositoryToken(Operation), useValue: mockRepos.operation },
        { provide: getRepositoryToken(Vehicle), useValue: mockRepos.vehicle },
        { provide: getRepositoryToken(Device), useValue: mockRepos.device },
      ],
    }).compile();

    service = module.get<AdminService>(AdminService);
    jest.clearAllMocks();
  });

  describe('Security', () => {
    it('should throw ForbiddenException when non-super_admin tries to access users', async () => {
      (TenantContext.isSuperAdmin as jest.Mock).mockReturnValue(false);

      await expect(service.findAllUsers()).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Tenant Management (MNY-153)', () => {
    beforeEach(() => {
      (TenantContext.isSuperAdmin as jest.Mock).mockReturnValue(true);
    });

    it('should find tenant by id', async () => {
      const tenant = { id: 1, name: 'Test Tenant', status: TenantStatus.ACTIVE } as Tenant;
      mockRepos.tenant.findOne.mockResolvedValue(tenant);

      const result = await service.findTenantById(1);
      expect(result).toEqual(tenant);
    });

    it('should throw NotFoundException when tenant not found', async () => {
      mockRepos.tenant.findOne.mockResolvedValue(null);

      await expect(service.findTenantById(999)).rejects.toThrow(NotFoundException);
    });

    it('should deactivate tenant', async () => {
      const tenant = { id: 1, name: 'Test', status: TenantStatus.ACTIVE } as Tenant;
      mockRepos.tenant.findOne.mockResolvedValue(tenant);
      mockRepos.tenant.save.mockResolvedValue({ ...tenant, status: TenantStatus.SUSPENDED });

      const result = await service.deactivateTenant(1);
      expect(result.status).toBe(TenantStatus.SUSPENDED);
    });
  });

  describe('User Management (MNY-154)', () => {
    beforeEach(() => {
      (TenantContext.isSuperAdmin as jest.Mock).mockReturnValue(true);
    });

    it('should find user by id', async () => {
      const user = { id: 1, name: 'Test User', email: 'test@test.com' } as User;
      mockRepos.user.findOne.mockResolvedValue(user);

      const result = await service.findUserById(1);
      expect(result).toEqual(user);
    });

    it('should deactivate user', async () => {
      const user = { id: 1, name: 'Test', status: UserStatus.ACTIVE } as User;
      mockRepos.user.findOne.mockResolvedValue(user);
      mockRepos.user.save.mockResolvedValue({ ...user, status: UserStatus.INACTIVE });

      const result = await service.deactivateUser(1);
      expect(result.status).toBe(UserStatus.INACTIVE);
    });

    it('should reset user password', async () => {
      const user = { id: 1, name: 'Test', passwordHash: 'old' } as User;
      mockRepos.user.findOne.mockResolvedValue(user);
      mockRepos.user.save.mockImplementation((u) => Promise.resolve(u));

      const result = await service.resetPassword(1, 'newpassword123');
      expect(result.passwordHash).not.toBe('old');
    });
  });

  describe('Operation Management (MNY-155)', () => {
    beforeEach(() => {
      (TenantContext.isSuperAdmin as jest.Mock).mockReturnValue(true);
    });

    it('should find operation by id', async () => {
      const operation = { id: 1, name: 'Test Op', status: OperationStatus.ACTIVE } as Operation;
      mockRepos.operation.findOne.mockResolvedValue(operation);

      const result = await service.findOperationById(1);
      expect(result).toEqual(operation);
    });

    it('should assign tenant to operation', async () => {
      const operation = { id: 1, name: 'Op', tenantId: 1 } as Operation;
      mockRepos.operation.findOne.mockResolvedValue(operation);
      mockRepos.tenant.findOne.mockResolvedValue({ id: 2 } as Tenant);
      mockRepos.operation.save.mockResolvedValue({ ...operation, tenantId: 2 });

      const result = await service.assignTenantToOperation(1, 2);
      expect(result.tenantId).toBe(2);
    });
  });

  describe('Vehicle Management (MNY-156)', () => {
    beforeEach(() => {
      (TenantContext.isSuperAdmin as jest.Mock).mockReturnValue(true);
    });

    it('should find vehicle by id', async () => {
      const vehicle = { id: 1, plate: 'ABC1234' } as Vehicle;
      mockRepos.vehicle.findOne.mockResolvedValue(vehicle);

      const result = await service.findVehicleById(1);
      expect(result).toEqual(vehicle);
    });

    it('should transfer vehicle to different operation', async () => {
      const vehicle = { id: 1, plate: 'ABC1234', operationId: 1 } as Vehicle;
      mockRepos.vehicle.findOne.mockResolvedValue(vehicle);
      mockRepos.operation.findOne.mockResolvedValue({ id: 2 } as Operation);
      mockRepos.vehicle.save.mockResolvedValue({ ...vehicle, operationId: 2 });

      const result = await service.transferVehicleToOperation(1, 2);
      expect(result.operationId).toBe(2);
    });
  });

  describe('Device Management (MNY-157)', () => {
    beforeEach(() => {
      (TenantContext.isSuperAdmin as jest.Mock).mockReturnValue(true);
    });

    it('should find device by id', async () => {
      const device = { id: 1, imei: '123456789012345' } as Device;
      mockRepos.device.findOne.mockResolvedValue(device);

      const result = await service.findDeviceById(1);
      expect(result).toEqual(device);
    });

    it('should activate device', async () => {
      const device = { id: 1, imei: '123456789012345', isActive: false, registrationStatus: DeviceRegistrationStatus.PENDING } as Device;
      const vehicle = { id: 10, operationId: 5, currentDeviceId: null } as Vehicle;
      const operation = { id: 5, tenantId: 3 };
      mockRepos.device.findOne.mockResolvedValue(device);
      mockRepos.vehicle.findOne.mockResolvedValue(vehicle);
      mockRepos.vehicle.save.mockResolvedValue({ ...vehicle, currentDeviceId: 1 });
      mockRepos.operation.findOne.mockResolvedValue(operation);
      mockRepos.device.save.mockResolvedValue({
        ...device,
        isActive: true,
        registrationStatus: DeviceRegistrationStatus.ACTIVE,
        tenantId: 3,
      });

      const result = await service.activateDevice(1, 10);
      expect(result.isActive).toBe(true);
      expect(result.registrationStatus).toBe(DeviceRegistrationStatus.ACTIVE);
    });

    it('should deactivate device', async () => {
      const device = { id: 1, imei: '123456789012345', isActive: true, registrationStatus: DeviceRegistrationStatus.ACTIVE } as Device;
      mockRepos.device.findOne.mockResolvedValue(device);
      mockRepos.device.save.mockResolvedValue({
        ...device,
        isActive: false,
        registrationStatus: DeviceRegistrationStatus.SUSPENDED,
      });

      const result = await service.deactivateDevice(1);
      expect(result.isActive).toBe(false);
    });
  });
});
