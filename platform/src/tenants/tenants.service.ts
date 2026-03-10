import { Injectable, NotFoundException, ForbiddenException, ConflictException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Tenant, TenantStatus } from '../entities/tenant.entity';
import { CreateTenantInput, UpdateTenantInput, TenantFilter } from './types/tenant.inputs';
import { JwtPayload } from '../auth/jwt.strategy';
import { TenantContext } from '../common/tenant/tenant.context';

@Injectable()
export class TenantsService {
  constructor(
    @InjectRepository(Tenant) private readonly tenantRepo: Repository<Tenant>,
  ) {}

  /**
   * Create a new tenant (only SUPER_ADMIN)
   */
  async create(input: CreateTenantInput, caller: JwtPayload): Promise<Tenant> {
    // Only SUPER_ADMIN can create tenants
    if (caller.role !== 'super_admin') {
      throw new ForbiddenException('Only SUPER_ADMIN can create tenants');
    }

    // Check if CNPJ already exists (if provided)
    if (input.cnpj) {
      const existingTenant = await this.tenantRepo.findOne({ where: { cnpj: input.cnpj } });
      if (existingTenant) {
        throw new ConflictException('Tenant with this CNPJ already exists');
      }
    }

    const tenant = this.tenantRepo.create();
    tenant.name = input.name;
    tenant.cnpj = input.cnpj ?? null;
    tenant.email = input.email ?? null;
    tenant.phone = input.phone ?? null;
    tenant.logo = input.logo ?? null;
    tenant.settings = (input.settings as Record<string, unknown> | undefined) ?? null;
    tenant.status = TenantStatus.ACTIVE;

    return this.tenantRepo.save(tenant);
  }

  /**
   * Find all tenants with optional filtering
   * SUPER_ADMIN sees all, others see only their own tenant
   */
  async findAll(filter?: TenantFilter): Promise<Tenant[]> {
    const qb = this.tenantRepo.createQueryBuilder('tenant');

    // Apply filters
    if (filter?.status) {
      qb.andWhere('tenant.status = :status', { status: filter.status });
    }

    if (filter?.search) {
      qb.andWhere('(tenant.name ILIKE :search OR tenant.cnpj ILIKE :search OR tenant.email ILIKE :search)', {
        search: `%${filter.search}%`,
      });
    }

    // Multi-tenant: non-super-admins only see their tenant
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId != null) {
        qb.andWhere('tenant.id = :tenantId', { tenantId });
      } else {
        // Regular users without tenant context shouldn't see any tenants
        return [];
      }
    }

    return qb.getMany();
  }

  /**
   * Find a tenant by ID
   * SUPER_ADMIN sees any, others see only their own tenant
   */
  async findOne(id: number): Promise<Tenant> {
    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    // Ensure tenant allowed
    this.ensureTenantAllowed(tenant);

    return tenant;
  }

  /**
   * Update a tenant
   * SUPER_ADMIN can update any, others can only update their own tenant
   */
  async update(id: number, input: UpdateTenantInput, caller: JwtPayload): Promise<Tenant> {
    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    // Check permissions
    if (caller.role !== 'super_admin' && caller.tenantId !== tenant.id) {
      throw new ForbiddenException('You can only update your own tenant');
    }

    // SUPER_ADMIN can change status, others cannot
    if (input.status && caller.role !== 'super_admin') {
      throw new ForbiddenException('Only SUPER_ADMIN can change tenant status');
    }

    // Update fields
    if (input.name !== undefined) tenant.name = input.name;
    if (input.email !== undefined) tenant.email = input.email;
    if (input.phone !== undefined) tenant.phone = input.phone;
    if (input.logo !== undefined) tenant.logo = input.logo;
    if (input.settings !== undefined) tenant.settings = (input.settings as Record<string, unknown> | undefined) ?? null;
    if (input.status !== undefined) tenant.status = input.status;

    return this.tenantRepo.save(tenant);
  }

  /**
   * Delete a tenant (only SUPER_ADMIN)
   */
  async delete(id: number, caller: JwtPayload): Promise<boolean> {
    // Only SUPER_ADMIN can delete tenants
    if (caller.role !== 'super_admin') {
      throw new ForbiddenException('Only SUPER_ADMIN can delete tenants');
    }

    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    await this.tenantRepo.remove(tenant);
    return true;
  }

  /**
   * Suspend a tenant (only SUPER_ADMIN)
   */
  async suspend(id: number, caller: JwtPayload): Promise<Tenant> {
    // Only SUPER_ADMIN can suspend tenants
    if (caller.role !== 'super_admin') {
      throw new ForbiddenException('Only SUPER_ADMIN can suspend tenants');
    }

    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    tenant.status = TenantStatus.SUSPENDED;
    return this.tenantRepo.save(tenant);
  }

  /**
   * Cancel a tenant (only SUPER_ADMIN)
   */
  async cancel(id: number, caller: JwtPayload): Promise<Tenant> {
    // Only SUPER_ADMIN can cancel tenants
    if (caller.role !== 'super_admin') {
      throw new ForbiddenException('Only SUPER_ADMIN can cancel tenants');
    }

    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    tenant.status = TenantStatus.CANCELLED;
    return this.tenantRepo.save(tenant);
  }

  /**
   * Activate (restore) a tenant (only SUPER_ADMIN)
   */
  async activate(id: number, caller: JwtPayload): Promise<Tenant> {
    if (caller.role !== 'super_admin') {
      throw new ForbiddenException('Only SUPER_ADMIN can activate tenants');
    }

    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    tenant.status = TenantStatus.ACTIVE;
    return this.tenantRepo.save(tenant);
  }

  /**
   * Ensure the current user has access to the tenant
   */
  private ensureTenantAllowed(tenant: Tenant): void {
    if (TenantContext.isSuperAdmin()) return;
    
    const tenantId = TenantContext.getTenantId();
    if (tenantId == null || tenant.id !== tenantId) {
      throw new ForbiddenException('Not allowed to access this tenant');
    }
  }
}
