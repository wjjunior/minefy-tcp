import {
  Resolver,
  Query,
  Mutation,
  Args,
  ID,
  ResolveField,
  Parent,
} from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TenantsService } from './tenants.service';
import { Tenant, User, Operation, Contract, Device } from './types/tenant.types';
import { CreateTenantInput, UpdateTenantInput, TenantFilter } from './types/tenant.inputs';
import { PermissionGuard, RequirePermissions } from '../operations/guards/permission.guard';
import { Permission } from '../common/rbac/permissions';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/jwt.strategy';
import { Tenant as TenantEntity } from '../entities/tenant.entity';
import { User as UserEntity } from '../entities/user.entity';
import { Operation as OperationEntity } from '../entities/operation.entity';
import { Contract as ContractEntity } from '../entities/contract.entity';
import { Device as DeviceEntity } from '../entities/device.entity';

@Resolver(() => Tenant)
export class TenantsResolver {
  constructor(
    private readonly tenantsService: TenantsService,
    @InjectRepository(UserEntity) private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(OperationEntity) private readonly operationRepo: Repository<OperationEntity>,
    @InjectRepository(ContractEntity) private readonly contractRepo: Repository<ContractEntity>,
    @InjectRepository(DeviceEntity) private readonly deviceRepo: Repository<DeviceEntity>,
  ) {}

  private toGraphQLTenant(tenant: TenantEntity): Tenant {
    return {
      ...tenant,
      settings: tenant.settings ? JSON.stringify(tenant.settings) : null,
    } as Tenant;
  }

  private toGraphQLTenants(tenants: TenantEntity[]): Tenant[] {
    return tenants.map(tenant => this.toGraphQLTenant(tenant));
  }

  // ==================== QUERIES ====================

  @Query(() => [Tenant], { name: 'tenants' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.TENANT_READ)
  async getTenants(
    @Args('filter', { nullable: true }) filter?: TenantFilter,
  ): Promise<Tenant[]> {
    const tenants = await this.tenantsService.findAll(filter);
    return this.toGraphQLTenants(tenants);
  }

  @Query(() => Tenant, { name: 'tenant' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.TENANT_READ)
  async getTenant(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<Tenant> {
    const tenant = await this.tenantsService.findOne(id);
    return this.toGraphQLTenant(tenant);
  }

  // ==================== MUTATIONS ====================

  @Mutation(() => Tenant, { name: 'createTenant' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.TENANT_CREATE)
  async createTenant(
    @Args('input') input: CreateTenantInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<Tenant> {
    const tenant = await this.tenantsService.create(input, user);
    return this.toGraphQLTenant(tenant);
  }

  @Mutation(() => Tenant, { name: 'updateTenant' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.TENANT_UPDATE)
  async updateTenant(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: UpdateTenantInput,
    @CurrentUser() user: JwtPayload,
  ): Promise<Tenant> {
    const tenant = await this.tenantsService.update(id, input, user);
    return this.toGraphQLTenant(tenant);
  }

  @Mutation(() => Boolean, { name: 'deleteTenant' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.TENANT_DELETE)
  async deleteTenant(
    @Args('id', { type: () => ID }) id: number,
    @CurrentUser() user: JwtPayload,
  ): Promise<boolean> {
    return this.tenantsService.delete(id, user);
  }

  @Mutation(() => Tenant, { name: 'suspendTenant' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.TENANT_UPDATE)
  async suspendTenant(
    @Args('id', { type: () => ID }) id: number,
    @CurrentUser() user: JwtPayload,
  ): Promise<Tenant> {
    const tenant = await this.tenantsService.suspend(id, user);
    return this.toGraphQLTenant(tenant);
  }

  @Mutation(() => Tenant, { name: 'cancelTenant' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.TENANT_UPDATE)
  async cancelTenant(
    @Args('id', { type: () => ID }) id: number,
    @CurrentUser() user: JwtPayload,
  ): Promise<Tenant> {
    const tenant = await this.tenantsService.cancel(id, user);
    return this.toGraphQLTenant(tenant);
  }

  @Mutation(() => Tenant, { name: 'activateTenant' })
  @UseGuards(PermissionGuard)
  @RequirePermissions(Permission.TENANT_UPDATE)
  async activateTenant(
    @Args('id', { type: () => ID }) id: number,
    @CurrentUser() user: JwtPayload,
  ): Promise<Tenant> {
    const tenant = await this.tenantsService.activate(id, user);
    return this.toGraphQLTenant(tenant);
  }

  // ==================== FIELD RESOLVERS ====================

  @ResolveField(() => [User])
  async users(@Parent() tenant: TenantEntity): Promise<UserEntity[]> {
    return this.userRepo.find({
      where: { tenantId: tenant.id },
      select: ['id', 'name', 'email', 'role', 'status'],
    });
  }

  @ResolveField(() => [Operation])
  async operations(@Parent() tenant: TenantEntity): Promise<OperationEntity[]> {
    return this.operationRepo.find({
      where: { tenantId: tenant.id },
      select: ['id', 'name', 'type', 'status'],
    });
  }

  @ResolveField(() => [Contract])
  async contracts(@Parent() tenant: TenantEntity): Promise<ContractEntity[]> {
    return this.contractRepo.find({
      where: { tenantId: tenant.id },
      select: ['id', 'status', 'startDate', 'endDate', 'maxDevices'],
    });
  }

  @ResolveField(() => [Device])
  async devices(@Parent() tenant: TenantEntity): Promise<DeviceEntity[]> {
    return this.deviceRepo.find({
      where: { tenantId: tenant.id },
      select: ['id', 'imei', 'isActive', 'registrationStatus'],
    });
  }
}