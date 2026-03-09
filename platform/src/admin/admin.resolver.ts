import { Resolver, Query, Mutation, Args, ID, Int } from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { AuthService } from '../auth/auth.service';
import { AuthPayload } from '../auth/types/auth.types';
import {
  AdminUserType,
  AdminTenantType,
  AdminOperationType,
  AdminVehicleType,
  AdminDeviceType,
  AdminUserConnectionType,
  AdminOperationConnectionType,
  AdminVehicleConnectionType,
  AdminDeviceConnectionType,
  AdminDashboardStatsType,
  BulkOperationResultType,
} from './types/admin.types';
import {
  AdminUserFilterInput,
  AdminCreateUserInput,
  AdminUpdateUserInput,
  AdminResetPasswordInput,
  AdminPaginationInput,
  AdminTenantFilterInput,
  AdminCreateTenantInput,
  AdminUpdateTenantInput,
  AdminOperationFilterInput,
  AdminCreateOperationInput,
  AdminUpdateOperationInput,
  AdminAssignTenantToOperationInput,
  AdminVehicleFilterInput,
  AdminCreateVehicleInput,
  AdminUpdateVehicleInput,
  AdminBulkVehicleOperationInput,
  AdminTransferVehicleInput,
  AdminDeviceFilterInput,
  AdminCreateDeviceInput,
  AdminUpdateDeviceInput,
  AdminAssignDeviceToVehicleInput,
  AdminActivateDeviceInput,
} from './types/admin.inputs';
import { Roles } from '../common/rbac/roles.decorator';
import { UserRole } from '../entities/user.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../common/rbac/roles.guard';

/**
 * Admin GraphQL Resolver
 *
 * Provides administrative CRUD operations for:
 * - Users (MNY-154)
 * - Tenants (MNY-153)
 * - Operations (MNY-155)
 * - Vehicles (MNY-156)
 * - Devices (MNY-157)
 *
 * All operations require SUPER_ADMIN role.
 */
@UseGuards(JwtAuthGuard, RolesGuard)
@Resolver()
export class AdminResolver {
  constructor(
    private readonly adminService: AdminService,
    private readonly authService: AuthService,
  ) {}

  // ==================== IMPERSONATE ====================

  @Mutation(() => AuthPayload, { name: 'adminImpersonateUser' })
  @Roles(UserRole.SUPER_ADMIN)
  async impersonateUser(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<AuthPayload> {
    const authResponse = await this.authService.impersonate(id);
    const user = await this.adminService.findUserById(id);
    return {
      accessToken: authResponse.accessToken,
      refreshToken: authResponse.refreshToken,
      user: user as any,
      expiresIn: authResponse.expiresIn,
    };
  }

  // ==================== DASHBOARD STATS ====================

  @Query(() => AdminDashboardStatsType, { name: 'adminDashboardStats' })
  @Roles(UserRole.SUPER_ADMIN)
  async getAdminDashboardStats(): Promise<AdminDashboardStatsType> {
    return this.adminService.getDashboardStats();
  }

  // ==================== TENANT ADMIN (MNY-153) ====================

  @Query(() => [AdminTenantType], { name: 'adminTenants' })
  @Roles(UserRole.SUPER_ADMIN)
  async getAdminTenants(
    @Args('filter', { nullable: true }) filter?: AdminTenantFilterInput,
  ): Promise<AdminTenantType[]> {
    return this.adminService.findAllTenants(filter) as any;
  }

  @Query(() => AdminTenantType, { name: 'adminTenant' })
  @Roles(UserRole.SUPER_ADMIN)
  async getAdminTenant(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<AdminTenantType> {
    return this.adminService.findTenantById(id) as any;
  }

  @Mutation(() => AdminTenantType, { name: 'adminCreateTenant' })
  @Roles(UserRole.SUPER_ADMIN)
  async createAdminTenant(
    @Args('input') input: AdminCreateTenantInput,
  ): Promise<AdminTenantType> {
    return this.adminService.createTenant(input) as any;
  }

  @Mutation(() => AdminTenantType, { name: 'adminUpdateTenant' })
  @Roles(UserRole.SUPER_ADMIN)
  async updateAdminTenant(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: AdminUpdateTenantInput,
  ): Promise<AdminTenantType> {
    return this.adminService.updateTenant(id, input) as any;
  }

  @Mutation(() => AdminTenantType, { name: 'adminDeactivateTenant' })
  @Roles(UserRole.SUPER_ADMIN)
  async deactivateAdminTenant(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<AdminTenantType> {
    return this.adminService.deactivateTenant(id) as any;
  }

  // ==================== USER ADMIN (MNY-154) ====================

  @Query(() => AdminUserConnectionType, { name: 'adminUsers' })
  @Roles(UserRole.SUPER_ADMIN)
  async getAdminUsers(
    @Args('filter', { nullable: true }) filter?: AdminUserFilterInput,
    @Args('pagination', { nullable: true }) pagination?: AdminPaginationInput,
  ): Promise<AdminUserConnectionType> {
    const { items, pageInfo } = await this.adminService.findAllUsers(filter, pagination);
    return {
      edges: items.map(user => ({ node: user as any, cursor: String(user.id) })),
      pageInfo: pageInfo as any,
    };
  }

  @Query(() => AdminUserType, { name: 'adminUser' })
  @Roles(UserRole.SUPER_ADMIN)
  async getAdminUser(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<AdminUserType> {
    return this.adminService.findUserById(id) as any;
  }

  @Mutation(() => AdminUserType, { name: 'adminCreateUser' })
  @Roles(UserRole.SUPER_ADMIN)
  async createAdminUser(
    @Args('input') input: AdminCreateUserInput,
  ): Promise<AdminUserType> {
    return this.adminService.createUser(input) as any;
  }

  @Mutation(() => AdminUserType, { name: 'adminUpdateUser' })
  @Roles(UserRole.SUPER_ADMIN)
  async updateAdminUser(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: AdminUpdateUserInput,
  ): Promise<AdminUserType> {
    return this.adminService.updateUser(id, input) as any;
  }

  @Mutation(() => AdminUserType, { name: 'adminDeactivateUser' })
  @Roles(UserRole.SUPER_ADMIN)
  async deactivateAdminUser(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<AdminUserType> {
    return this.adminService.deactivateUser(id) as any;
  }

  @Mutation(() => AdminUserType, { name: 'adminActivateUser' })
  @Roles(UserRole.SUPER_ADMIN)
  async activateAdminUser(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<AdminUserType> {
    return this.adminService.activateUser(id) as any;
  }

  @Mutation(() => AdminUserType, { name: 'adminResetPassword' })
  @Roles(UserRole.SUPER_ADMIN)
  async resetAdminUserPassword(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: AdminResetPasswordInput,
  ): Promise<AdminUserType> {
    return this.adminService.resetPassword(id, input.newPassword) as any;
  }

  @Mutation(() => AdminUserType, { name: 'adminInviteUser' })
  @Roles(UserRole.SUPER_ADMIN)
  async inviteAdminUser(
    @Args('input') input: AdminCreateUserInput,
  ): Promise<AdminUserType> {
    return this.adminService.inviteUser(input) as any;
  }

  // ==================== OPERATION ADMIN (MNY-155) ====================

  @Query(() => AdminOperationConnectionType, { name: 'adminAllOperations' })
  @Roles(UserRole.SUPER_ADMIN)
  async getAdminAllOperations(
    @Args('filter', { nullable: true }) filter?: AdminOperationFilterInput,
    @Args('pagination', { nullable: true }) pagination?: AdminPaginationInput,
  ): Promise<AdminOperationConnectionType> {
    const { items, pageInfo } = await this.adminService.findAllOperations(filter, pagination);
    return {
      edges: items.map(op => ({ node: op as any, cursor: String(op.id) })),
      pageInfo: pageInfo as any,
    };
  }

  @Query(() => AdminOperationType, { name: 'adminOperation' })
  @Roles(UserRole.SUPER_ADMIN)
  async getAdminOperation(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<AdminOperationType> {
    return this.adminService.findOperationById(id) as any;
  }

  @Mutation(() => AdminOperationType, { name: 'adminCreateOperation' })
  @Roles(UserRole.SUPER_ADMIN)
  async createAdminOperation(
    @Args('input') input: AdminCreateOperationInput,
  ): Promise<AdminOperationType> {
    return this.adminService.createOperation(input) as any;
  }

  @Mutation(() => AdminOperationType, { name: 'adminUpdateOperation' })
  @Roles(UserRole.SUPER_ADMIN)
  async updateAdminOperation(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: AdminUpdateOperationInput,
  ): Promise<AdminOperationType> {
    return this.adminService.updateOperation(id, input) as any;
  }

  @Mutation(() => Boolean, { name: 'adminDeleteOperation' })
  @Roles(UserRole.SUPER_ADMIN)
  async deleteAdminOperation(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<boolean> {
    return this.adminService.deleteOperation(id);
  }

  @Mutation(() => AdminOperationType, { name: 'adminAssignTenantToOperation' })
  @Roles(UserRole.SUPER_ADMIN)
  async assignTenantToOperation(
    @Args('input') input: AdminAssignTenantToOperationInput,
  ): Promise<AdminOperationType> {
    return this.adminService.assignTenantToOperation(input.operationId, input.tenantId) as any;
  }

  // ==================== VEHICLE ADMIN (MNY-156) ====================

  @Query(() => AdminVehicleConnectionType, { name: 'adminAllVehicles' })
  @Roles(UserRole.SUPER_ADMIN)
  async getAdminAllVehicles(
    @Args('filter', { nullable: true }) filter?: AdminVehicleFilterInput,
    @Args('pagination', { nullable: true }) pagination?: AdminPaginationInput,
  ): Promise<AdminVehicleConnectionType> {
    const { items, pageInfo } = await this.adminService.findAllVehicles(filter, pagination);
    return {
      edges: items.map(v => ({ node: v as any, cursor: String(v.id) })),
      pageInfo: pageInfo as any,
    };
  }

  @Query(() => AdminVehicleType, { name: 'adminVehicle' })
  @Roles(UserRole.SUPER_ADMIN)
  async getAdminVehicle(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<AdminVehicleType> {
    return this.adminService.findVehicleById(id) as any;
  }

  @Mutation(() => AdminVehicleType, { name: 'adminCreateVehicle' })
  @Roles(UserRole.SUPER_ADMIN)
  async createAdminVehicle(
    @Args('input') input: AdminCreateVehicleInput,
  ): Promise<AdminVehicleType> {
    return this.adminService.createVehicle(input) as any;
  }

  @Mutation(() => AdminVehicleType, { name: 'adminUpdateVehicle' })
  @Roles(UserRole.SUPER_ADMIN)
  async updateAdminVehicle(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: AdminUpdateVehicleInput,
  ): Promise<AdminVehicleType> {
    return this.adminService.updateVehicle(id, input) as any;
  }

  @Mutation(() => Boolean, { name: 'adminDeleteVehicle' })
  @Roles(UserRole.SUPER_ADMIN)
  async deleteAdminVehicle(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<boolean> {
    return this.adminService.deleteVehicle(id);
  }

  @Mutation(() => BulkOperationResultType, { name: 'adminBulkUpdateVehicleStatus' })
  @Roles(UserRole.SUPER_ADMIN)
  async bulkUpdateVehicleStatus(
    @Args('input') input: AdminBulkVehicleOperationInput,
  ): Promise<BulkOperationResultType> {
    return this.adminService.bulkUpdateVehicleStatus(input.vehicleIds, input.newStatus) as any;
  }

  @Mutation(() => AdminVehicleType, { name: 'adminTransferVehicle' })
  @Roles(UserRole.SUPER_ADMIN)
  async transferVehicle(
    @Args('input') input: AdminTransferVehicleInput,
  ): Promise<AdminVehicleType> {
    return this.adminService.transferVehicleToOperation(input.vehicleId, input.targetOperationId) as any;
  }

  // ==================== DEVICE ADMIN (MNY-157) ====================

  @Query(() => AdminDeviceConnectionType, { name: 'adminAllDevices' })
  @Roles(UserRole.SUPER_ADMIN)
  async getAdminAllDevices(
    @Args('filter', { nullable: true }) filter?: AdminDeviceFilterInput,
    @Args('pagination', { nullable: true }) pagination?: AdminPaginationInput,
  ): Promise<AdminDeviceConnectionType> {
    const { items, pageInfo } = await this.adminService.findAllDevices(filter, pagination);
    return {
      edges: items.map(d => ({ node: d as any, cursor: String(d.id) })),
      pageInfo: pageInfo as any,
    };
  }

  @Query(() => AdminDeviceType, { name: 'adminDevice' })
  @Roles(UserRole.SUPER_ADMIN)
  async getAdminDevice(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<AdminDeviceType> {
    return this.adminService.findDeviceById(id) as any;
  }

  @Mutation(() => AdminDeviceType, { name: 'adminCreateDevice' })
  @Roles(UserRole.SUPER_ADMIN)
  async createAdminDevice(
    @Args('input') input: AdminCreateDeviceInput,
  ): Promise<AdminDeviceType> {
    return this.adminService.createDevice(input) as any;
  }

  @Mutation(() => AdminDeviceType, { name: 'adminUpdateDevice' })
  @Roles(UserRole.SUPER_ADMIN)
  async updateAdminDevice(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: AdminUpdateDeviceInput,
  ): Promise<AdminDeviceType> {
    return this.adminService.updateDevice(id, input) as any;
  }

  @Mutation(() => AdminDeviceType, { name: 'adminActivateDevice' })
  @Roles(UserRole.SUPER_ADMIN)
  async activateAdminDevice(
    @Args('input') input: AdminActivateDeviceInput,
  ): Promise<AdminDeviceType> {
    return this.adminService.activateDevice(input.deviceId, input.vehicleId) as any;
  }

  @Mutation(() => AdminDeviceType, { name: 'adminDeactivateDevice' })
  @Roles(UserRole.SUPER_ADMIN)
  async deactivateAdminDevice(
    @Args('id', { type: () => ID }) id: number,
  ): Promise<AdminDeviceType> {
    return this.adminService.deactivateDevice(id) as any;
  }

  @Mutation(() => AdminDeviceType, { name: 'adminAssignDeviceToVehicle' })
  @Roles(UserRole.SUPER_ADMIN)
  async assignDeviceToVehicle(
    @Args('input') input: AdminAssignDeviceToVehicleInput,
  ): Promise<AdminDeviceType> {
    return this.adminService.assignDeviceToVehicle(input.deviceId, input.vehicleId) as any;
  }
}
