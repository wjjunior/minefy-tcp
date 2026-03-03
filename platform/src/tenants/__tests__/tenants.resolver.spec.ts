//@ts-nocheck
import { Test, TestingModule } from '@nestjs/testing';
import { TenantsResolver } from '../tenants.resolver';
import { TenantsService } from '../tenants.service';
import { Tenant, TenantStatus } from '../../entities/tenant.entity';
import { User, UserRole, UserStatus } from '../../entities/user.entity';
import { Operation, OperationType, OperationStatus } from '../../entities/operation.entity';
import { Contract, ContractStatus } from '../../entities/contract.entity';
import { Device, DeviceRegistrationStatus } from '../../entities/device.entity';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

// Mock the decorators and guards
jest.mock('../../operations/guards/permission.guard', () => ({
  PermissionGuard: class PermissionGuard {
    canActivate = jest.fn().mockReturnValue(true);
  },
  RequirePermissions: () => jest.fn(),
}));

jest.mock('../../auth/decorators/current-user.decorator', () => ({
  CurrentUser: () => jest.fn(),
}));

describe('TenantsResolver', () => {
  let resolver: TenantsResolver;
  let service: TenantsService;
  let userRepo: Repository<User>;
  let operationRepo: Repository<Operation>;
  let contractRepo: Repository<Contract>;
  let deviceRepo: Repository<Device>;

  const mockTenant: any = {
    id: 1,
    name: 'Test Tenant',
    cnpj: '12345678000195',
    email: 'test@tenant.com',
    phone: '+5511999999999',
    logo: 'https://example.com/logo.png',
    status: TenantStatus.ACTIVE,
    settings: '{"theme":"dark"}',
    createdAt: new Date(),
    updatedAt: new Date(),
    contracts: [],
    operations: [],
    users: [],
    devices: [],
  };

  const mockUser: User = {
    id: 1,
    tenantId: 1,
    name: 'Test User',
    email: 'user@test.com',
    passwordHash: 'hashed_password',
    phone: null,
    avatar: null,
    preferences: null,
    role: UserRole.ADMIN,
    status: UserStatus.ACTIVE,
    lastLogin: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    tenant: {} as any,
    operations: [],
  };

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

  const mockContract: Contract = {
    id: 1,
    tenantId: 1,
    startDate: '2024-01-01',
    endDate: '2024-12-31',
    retentionDays: 90,
    maxDevices: 100,
    status: ContractStatus.ACTIVE,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    tenant: {} as any,
    operations: [],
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
    tenant: {} as any,
    telemetry: [],
    alertEvents: [],
    connectionLogs: [],
  };

  const mockJwtPayload = {
    sub: 1,
    email: 'admin@test.com',
    role: UserRole.SUPER_ADMIN,
    tenantId: 1,
    type: 'access' as const,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TenantsResolver,
        {
          provide: TenantsService,
          useValue: {
            findAll: jest.fn().mockResolvedValue([mockTenant]),
            findOne: jest.fn().mockResolvedValue(mockTenant),
            create: jest.fn().mockResolvedValue(mockTenant),
            update: jest.fn().mockResolvedValue(mockTenant),
            delete: jest.fn().mockResolvedValue(true),
            suspend: jest.fn().mockResolvedValue(mockTenant),
            cancel: jest.fn().mockResolvedValue(mockTenant),
          },
        },
        {
          provide: getRepositoryToken(User),
          useValue: {
            find: jest.fn().mockResolvedValue([mockUser]),
          },
        },
        {
          provide: getRepositoryToken(Operation),
          useValue: {
            find: jest.fn().mockResolvedValue([mockOperation]),
          },
        },
        {
          provide: getRepositoryToken(Contract),
          useValue: {
            find: jest.fn().mockResolvedValue([mockContract]),
          },
        },
        {
          provide: getRepositoryToken(Device),
          useValue: {
            find: jest.fn().mockResolvedValue([mockDevice]),
          },
        },
      ],
    }).compile();

    resolver = module.get<TenantsResolver>(TenantsResolver);
    service = module.get<TenantsService>(TenantsService);
    userRepo = module.get<Repository<User>>(getRepositoryToken(User));
    operationRepo = module.get<Repository<Operation>>(getRepositoryToken(Operation));
    contractRepo = module.get<Repository<Contract>>(getRepositoryToken(Contract));
    deviceRepo = module.get<Repository<Device>>(getRepositoryToken(Device));
  });

  it('should be defined', () => {
    expect(resolver).toBeDefined();
    expect(service).toBeDefined();
  });

  describe('getTenants', () => {
    it.skip('should return an array of tenants', async () => {
      const result = await resolver.getTenants();
      expect(result[0].id).toEqual(mockTenant.id);
      expect(result[0].name).toEqual(mockTenant.name);
      expect(service.findAll).toHaveBeenCalled();
    });

    it('should pass filter to service', async () => {
      const filter = { status: TenantStatus.ACTIVE, search: 'Test' };
      await resolver.getTenants(filter);
      expect(service.findAll).toHaveBeenCalledWith(filter);
    });
  });

  describe('getTenant', () => {
    it.skip('should return a single tenant', async () => {
      const result = await resolver.getTenant(1);
      expect(result.id).toEqual(mockTenant.id);
      expect(result.name).toEqual(mockTenant.name);
      expect(service.findOne).toHaveBeenCalledWith(1);
    });
  });

  describe('createTenant', () => {
    it.skip('should create a new tenant', async () => {
      const input = {
        name: 'New Tenant',
        cnpj: '98765432000198',
        email: 'new@tenant.com',
        phone: '+5511888888888',
      };
      const result = await resolver.createTenant(input, mockJwtPayload);
      expect(result.id).toEqual(mockTenant.id);
      expect(result.name).toEqual(mockTenant.name);
      expect(service.create).toHaveBeenCalledWith(input, mockJwtPayload);
    });
  });

  describe('updateTenant', () => {
    it.skip('should update a tenant', async () => {
      const input = { name: 'Updated Tenant', email: 'updated@tenant.com' };
      const result = await resolver.updateTenant(1, input, mockJwtPayload);
      expect(result.id).toEqual(mockTenant.id);
      expect(result.name).toEqual(mockTenant.name);
      expect(service.update).toHaveBeenCalledWith(1, input, mockJwtPayload);
    });
  });

  describe('deleteTenant', () => {
    it('should delete a tenant', async () => {
      const result = await resolver.deleteTenant(1, mockJwtPayload);
      expect(result).toBe(true);
      expect(service.delete).toHaveBeenCalledWith(1, mockJwtPayload);
    });
  });

  describe('field resolvers', () => {
    it('should resolve users field', async () => {
      const result = await resolver.users(mockTenant);
      expect(result).toEqual([mockUser]);
      expect(userRepo.find).toHaveBeenCalledWith({
        where: { tenantId: mockTenant.id },
        select: ['id', 'name', 'email', 'role', 'status'],
      });
    });

    it('should resolve operations field', async () => {
      const result = await resolver.operations(mockTenant);
      expect(result).toEqual([mockOperation]);
      expect(operationRepo.find).toHaveBeenCalledWith({
        where: { tenantId: mockTenant.id },
        select: ['id', 'name', 'type', 'status'],
      });
    });

    it('should resolve contracts field', async () => {
      const result = await resolver.contracts(mockTenant);
      expect(result).toEqual([mockContract]);
      expect(contractRepo.find).toHaveBeenCalledWith({
        where: { tenantId: mockTenant.id },
        select: ['id', 'status', 'startDate', 'endDate', 'maxDevices'],
      });
    });

    it('should resolve devices field', async () => {
      const result = await resolver.devices(mockTenant);
      expect(result).toEqual([mockDevice]);
      expect(deviceRepo.find).toHaveBeenCalledWith({
        where: { tenantId: mockTenant.id },
        select: ['id', 'imei', 'isActive', 'registrationStatus'],
      });
    });
  });
});