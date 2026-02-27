import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TenantsService } from '../tenants.service';
import { Tenant, TenantStatus } from '../../entities/tenant.entity';
import { UserRole } from '../../entities/user.entity';
import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';

// Mock TenantContext
jest.mock('../../common/tenant/tenant.context', () => ({
  TenantContext: {
    isSuperAdmin: jest.fn().mockReturnValue(false),
    getTenantId: jest.fn().mockReturnValue(1),
  },
}));

describe('TenantsService', () => {
  let service: TenantsService;
  let tenantRepo: Repository<Tenant>;

  const mockTenant: Tenant = {
    id: 1,
    name: 'Test Tenant',
    cnpj: '12345678000195',
    email: 'test@tenant.com',
    phone: '+5511999999999',
    logo: 'https://example.com/logo.png',
    status: TenantStatus.ACTIVE,
    settings: { theme: 'dark' },
    createdAt: new Date(),
    updatedAt: new Date(),
    contracts: [],
    operations: [],
    users: [],
    devices: [],
  };

  const mockSuperAdminPayload = {
    sub: 1,
    email: 'superadmin@test.com',
    role: UserRole.SUPER_ADMIN,
    tenantId: null,
    type: 'access' as const,
  };

  const mockOwnerPayload = {
    sub: 2,
    email: 'owner@test.com',
    role: UserRole.OWNER,
    tenantId: 1,
    type: 'access' as const,
  };

  const mockOtherOwnerPayload = {
    sub: 3,
    email: 'other@test.com',
    role: UserRole.OWNER,
    tenantId: 2,
    type: 'access' as const,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TenantsService,
        {
          provide: getRepositoryToken(Tenant),
          useValue: {
            create: jest.fn().mockReturnValue(mockTenant),
            save: jest.fn().mockResolvedValue(mockTenant),
            findOne: jest.fn().mockResolvedValue(mockTenant),
            find: jest.fn().mockResolvedValue([mockTenant]),
            createQueryBuilder: jest.fn(() => ({
              andWhere: jest.fn().mockReturnThis(),
              getMany: jest.fn().mockResolvedValue([mockTenant]),
            })),
            remove: jest.fn().mockResolvedValue(true),
          },
        },
      ],
    }).compile();

    service = module.get<TenantsService>(TenantsService);
    tenantRepo = module.get<Repository<Tenant>>(getRepositoryToken(Tenant));
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create a tenant as SUPER_ADMIN', async () => {
      const input = {
        name: 'New Tenant',
        cnpj: '98765432000198',
        email: 'new@tenant.com',
        phone: '+5511888888888',
      };

      jest.spyOn(tenantRepo, 'findOne').mockResolvedValueOnce(null); // No existing tenant with CNPJ

      const result = await service.create(input, mockSuperAdminPayload);
      expect(result).toEqual(mockTenant);
      expect(tenantRepo.create).toHaveBeenCalled();
      expect(tenantRepo.save).toHaveBeenCalled();
    });

    it('should throw ForbiddenException if not SUPER_ADMIN', async () => {
      const input = {
        name: 'New Tenant',
        cnpj: '98765432000198',
        email: 'new@tenant.com',
      };

      await expect(service.create(input, mockOwnerPayload)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw ConflictException if CNPJ already exists', async () => {
      const input = {
        name: 'New Tenant',
        cnpj: '12345678000195', // Same as mockTenant
        email: 'new@tenant.com',
      };

      await expect(service.create(input, mockSuperAdminPayload)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findAll', () => {
    it('should return tenants with filter', async () => {
      const filter = { status: TenantStatus.ACTIVE, search: 'Test' };
      const result = await service.findAll(filter);
      expect(result).toEqual([mockTenant]);
    });

    it('should return empty array for non-super-admin without tenant context', async () => {
      const { TenantContext } = require('../../common/tenant/tenant.context');
      TenantContext.getTenantId.mockReturnValueOnce(null);

      const result = await service.findAll();
      expect(result).toEqual([]);
    });
  });

  describe('findOne', () => {
    it('should return a tenant', async () => {
      const result = await service.findOne(1);
      expect(result).toEqual(mockTenant);
      expect(tenantRepo.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
    });

    it('should throw NotFoundException if tenant not found', async () => {
      jest.spyOn(tenantRepo, 'findOne').mockResolvedValueOnce(null);
      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException if tenant not allowed', async () => {
      const { TenantContext } = require('../../common/tenant/tenant.context');
      TenantContext.getTenantId.mockReturnValueOnce(999); // Different tenant

      await expect(service.findOne(1)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('update', () => {
    it('should update tenant as SUPER_ADMIN', async () => {
      const input = { name: 'Updated Tenant', status: TenantStatus.SUSPENDED };
      const result = await service.update(1, input, mockSuperAdminPayload);
      expect(result).toEqual(mockTenant);
    });

    it('should update own tenant as owner', async () => {
      const input = { name: 'Updated Tenant' };
      const result = await service.update(1, input, mockOwnerPayload);
      expect(result).toEqual(mockTenant);
    });

    it('should throw ForbiddenException if updating other tenant as owner', async () => {
      const input = { name: 'Updated Tenant' };
      await expect(service.update(1, input, mockOtherOwnerPayload)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('should throw ForbiddenException if non-SUPER_ADMIN tries to change status', async () => {
      const input = { status: TenantStatus.SUSPENDED };
      await expect(service.update(1, input, mockOwnerPayload)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('delete', () => {
    it('should delete tenant as SUPER_ADMIN', async () => {
      const result = await service.delete(1, mockSuperAdminPayload);
      expect(result).toBe(true);
      expect(tenantRepo.remove).toHaveBeenCalled();
    });

    it('should throw ForbiddenException if not SUPER_ADMIN', async () => {
      await expect(service.delete(1, mockOwnerPayload)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('suspend', () => {
    it('should suspend tenant as SUPER_ADMIN', async () => {
      const updatedTenant = { ...mockTenant, status: TenantStatus.SUSPENDED };
      jest.spyOn(tenantRepo, 'save').mockResolvedValueOnce(updatedTenant);

      const result = await service.suspend(1, mockSuperAdminPayload);
      expect(result.status).toBe(TenantStatus.SUSPENDED);
    });

    it('should throw ForbiddenException if not SUPER_ADMIN', async () => {
      await expect(service.suspend(1, mockOwnerPayload)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('cancel', () => {
    it('should cancel tenant as SUPER_ADMIN', async () => {
      const updatedTenant = { ...mockTenant, status: TenantStatus.CANCELLED };
      jest.spyOn(tenantRepo, 'save').mockResolvedValueOnce(updatedTenant);

      const result = await service.cancel(1, mockSuperAdminPayload);
      expect(result.status).toBe(TenantStatus.CANCELLED);
    });

    it('should throw ForbiddenException if not SUPER_ADMIN', async () => {
      await expect(service.cancel(1, mockOwnerPayload)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });
});