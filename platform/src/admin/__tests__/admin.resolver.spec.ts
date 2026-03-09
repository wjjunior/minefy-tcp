import { Test, TestingModule } from '@nestjs/testing';
import { AdminResolver } from '../admin.resolver';
import { AdminService } from '../admin.service';
import { AuthService } from '../../auth/auth.service';
import { UserRole, UserStatus } from '../../entities/user.entity';
import { TenantStatus } from '../../entities/tenant.entity';
import { OperationStatus, OperationType } from '../../entities/operation.entity';
import { VehicleStatus } from '../../entities/vehicle.entity';
import { DeviceRegistrationStatus } from '../../entities/device.entity';

describe('AdminResolver', () => {
  let resolver: AdminResolver;

  const mockAdminService = {
    // Tenant methods
    findAllTenants: jest.fn(),
    findTenantById: jest.fn(),
    createTenant: jest.fn(),
    updateTenant: jest.fn(),
    deactivateTenant: jest.fn(),

    // User methods
    findAllUsers: jest.fn(),
    findUserById: jest.fn(),
    createUser: jest.fn(),
    updateUser: jest.fn(),
    deactivateUser: jest.fn(),
    resetPassword: jest.fn(),
    inviteUser: jest.fn(),

    // Operation methods
    findAllOperations: jest.fn(),
    findOperationById: jest.fn(),
    createOperation: jest.fn(),
    updateOperation: jest.fn(),
    deleteOperation: jest.fn(),
    assignTenantToOperation: jest.fn(),

    // Vehicle methods
    findAllVehicles: jest.fn(),
    findVehicleById: jest.fn(),
    createVehicle: jest.fn(),
    updateVehicle: jest.fn(),
    deleteVehicle: jest.fn(),
    bulkUpdateVehicleStatus: jest.fn(),
    transferVehicleToOperation: jest.fn(),

    // Device methods
    findAllDevices: jest.fn(),
    findDeviceById: jest.fn(),
    createDevice: jest.fn(),
    updateDevice: jest.fn(),
    activateDevice: jest.fn(),
    deactivateDevice: jest.fn(),
    assignDeviceToVehicle: jest.fn(),
  };

  const mockAuthService = {
    impersonate: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdminResolver,
        { provide: AdminService, useValue: mockAdminService },
        { provide: AuthService, useValue: mockAuthService },
      ],
    }).compile();

    resolver = module.get<AdminResolver>(AdminResolver);
    jest.clearAllMocks();
  });

  describe('Tenant Queries (MNY-153)', () => {
    it('should query adminTenants', async () => {
      const tenants = [{ id: 1, name: 'Tenant 1', status: TenantStatus.ACTIVE }];
      mockAdminService.findAllTenants.mockResolvedValue(tenants);

      const result = await resolver.getAdminTenants({ status: 'ACTIVE' as any });
      expect(result).toEqual(tenants);
      expect(mockAdminService.findAllTenants).toHaveBeenCalledWith({ status: 'ACTIVE' });
    });

    it('should query adminTenant by id', async () => {
      const tenant = { id: 1, name: 'Tenant 1' };
      mockAdminService.findTenantById.mockResolvedValue(tenant);

      const result = await resolver.getAdminTenant(1);
      expect(result).toEqual(tenant);
      expect(mockAdminService.findTenantById).toHaveBeenCalledWith(1);
    });

    it('should create tenant', async () => {
      const input = { name: 'New Tenant', cnpj: '12345678901234', email: 'tenant@test.com' };
      const tenant = { id: 1, ...input, status: TenantStatus.ACTIVE };
      mockAdminService.createTenant.mockResolvedValue(tenant);

      const result = await resolver.createAdminTenant(input as any);
      expect(result).toEqual(tenant);
    });

    it('should update tenant', async () => {
      const input = { name: 'Updated Tenant' };
      const tenant = { id: 1, name: 'Updated Tenant' };
      mockAdminService.updateTenant.mockResolvedValue(tenant);

      const result = await resolver.updateAdminTenant(1, input as any);
      expect(result).toEqual(tenant);
    });

    it('should deactivate tenant', async () => {
      const tenant = { id: 1, name: 'Tenant', status: TenantStatus.SUSPENDED };
      mockAdminService.deactivateTenant.mockResolvedValue(tenant);

      const result = await resolver.deactivateAdminTenant(1);
      expect(result.status).toBe(TenantStatus.SUSPENDED);
    });
  });

  describe('User Queries (MNY-154)', () => {
    it('should query adminUsers with pagination', async () => {
      const users = [{ id: 1, name: 'User 1', email: 'user@test.com' }];
      const pageInfo = { hasNextPage: false, hasPreviousPage: false, startCursor: '1', endCursor: '1', totalCount: 1 };
      mockAdminService.findAllUsers.mockResolvedValue({ items: users, pageInfo });

      const result = await resolver.getAdminUsers({ role: 'ADMIN' as any }, { page: 1, limit: 20 });
      expect(result.edges).toHaveLength(1);
      expect(result.pageInfo.totalCount).toBe(1);
    });

    it('should query adminUser by id', async () => {
      const user = { id: 1, name: 'User', email: 'user@test.com' };
      mockAdminService.findUserById.mockResolvedValue(user);

      const result = await resolver.getAdminUser(1);
      expect(result).toEqual(user);
    });

    it('should create user', async () => {
      const input = { name: 'New User', email: 'new@test.com', password: 'password123', role: UserRole.ADMIN };
      const user = { id: 1, ...input, status: UserStatus.ACTIVE };
      mockAdminService.createUser.mockResolvedValue(user);

      const result = await resolver.createAdminUser(input as any);
      expect(result).toEqual(user);
    });

    it('should reset password', async () => {
      const input = { newPassword: 'newpass123', sendEmail: true };
      const user = { id: 1, name: 'User', email: 'user@test.com' };
      mockAdminService.resetPassword.mockResolvedValue(user);

      const result = await resolver.resetAdminUserPassword(1, input);
      expect(result).toEqual(user);
    });

    it('should invite user', async () => {
      const input = { name: 'Invited User', email: 'invited@test.com', password: 'temp', role: UserRole.OPERATOR };
      const user = { id: 1, ...input, status: UserStatus.INVITED };
      mockAdminService.inviteUser.mockResolvedValue(user);

      const result = await resolver.inviteAdminUser(input as any);
      expect(result.status).toBe(UserStatus.INVITED);
    });
  });

  describe('Operation Queries (MNY-155)', () => {
    it('should query adminAllOperations across tenants', async () => {
      const operations = [{ id: 1, name: 'Operation 1', tenantId: 1 }];
      const pageInfo = { hasNextPage: false, hasPreviousPage: false, startCursor: '1', endCursor: '1', totalCount: 1 };
      mockAdminService.findAllOperations.mockResolvedValue({ items: operations, pageInfo });

      const result = await resolver.getAdminAllOperations({ tenantId: 1 }, { page: 1, limit: 20 });
      expect(result.edges).toHaveLength(1);
    });

    it('should create operation', async () => {
      const input = { tenantId: 1, name: 'New Operation', type: OperationType.MINING, timezone: 'America/Sao_Paulo' };
      const operation = { id: 1, ...input, status: OperationStatus.ACTIVE };
      mockAdminService.createOperation.mockResolvedValue(operation);

      const result = await resolver.createAdminOperation(input as any);
      expect(result).toEqual(operation);
    });

    it('should assign tenant to operation', async () => {
      const input = { operationId: 1, tenantId: 2 };
      const operation = { id: 1, name: 'Op', tenantId: 2 };
      mockAdminService.assignTenantToOperation.mockResolvedValue(operation);

      const result = await resolver.assignTenantToOperation(input);
      expect(result.tenantId).toBe(2);
    });
  });

  describe('Vehicle Queries (MNY-156)', () => {
    it('should query adminAllVehicles with filters', async () => {
      const vehicles = [{ id: 1, plate: 'ABC1234', operationId: 1 }];
      const pageInfo = { hasNextPage: false, hasPreviousPage: false, startCursor: '1', endCursor: '1', totalCount: 1 };
      mockAdminService.findAllVehicles.mockResolvedValue({ items: vehicles, pageInfo });

      const result = await resolver.getAdminAllVehicles({ status: 'ACTIVE' as any, search: 'ABC' }, { page: 1, limit: 20 });
      expect(result.edges).toHaveLength(1);
    });

    it('should bulk update vehicle status', async () => {
      const input = { vehicleIds: [1, 2, 3], newStatus: 'INACTIVE' };
      const result = { success: true, processedCount: 3, successCount: 3, errors: [] };
      mockAdminService.bulkUpdateVehicleStatus.mockResolvedValue(result);

      const response = await resolver.bulkUpdateVehicleStatus(input as any);
      expect(response.success).toBe(true);
      expect(response.successCount).toBe(3);
    });

    it('should transfer vehicle between operations', async () => {
      const input = { vehicleId: 1, targetOperationId: 2 };
      const vehicle = { id: 1, plate: 'ABC1234', operationId: 2 };
      mockAdminService.transferVehicleToOperation.mockResolvedValue(vehicle);

      const result = await resolver.transferVehicle(input);
      expect(result.operationId).toBe(2);
    });
  });

  describe('Device Queries (MNY-157)', () => {
    it('should query adminAllDevices with status filter', async () => {
      const devices = [{ id: 1, imei: '123456789012345', registrationStatus: DeviceRegistrationStatus.ACTIVE }];
      const pageInfo = { hasNextPage: false, hasPreviousPage: false, startCursor: '1', endCursor: '1', totalCount: 1 };
      mockAdminService.findAllDevices.mockResolvedValue({ items: devices, pageInfo });

      const result = await resolver.getAdminAllDevices({ registrationStatus: 'ACTIVE' as any }, { page: 1, limit: 20 });
      expect(result.edges).toHaveLength(1);
    });

    it('should activate device', async () => {
      const device = { id: 1, imei: '123456789012345', isActive: true, registrationStatus: DeviceRegistrationStatus.ACTIVE };
      mockAdminService.activateDevice.mockResolvedValue(device);

      const result = await resolver.activateAdminDevice({ deviceId: 1, vehicleId: 10 });
      expect(result.isActive).toBe(true);
      expect(mockAdminService.activateDevice).toHaveBeenCalledWith(1, 10);
    });

    it('should assign device to vehicle', async () => {
      const input = { deviceId: 1, vehicleId: 2 };
      const device = { id: 1, imei: '123456789012345' };
      mockAdminService.assignDeviceToVehicle.mockResolvedValue(device);

      const result = await resolver.assignDeviceToVehicle(input);
      expect(result).toEqual(device);
    });
  });
});
