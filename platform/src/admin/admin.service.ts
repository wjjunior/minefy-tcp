import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { hash } from 'bcrypt';
import { User, UserRole, UserStatus } from '../entities/user.entity';
import { Tenant, TenantStatus } from '../entities/tenant.entity';
import { Operation, OperationStatus, OperationType } from '../entities/operation.entity';
import { Vehicle, VehicleStatus, VehicleType } from '../entities/vehicle.entity';
import { Device, DeviceRegistrationStatus } from '../entities/device.entity';
import { TenantContext } from '../common/tenant/tenant.context';
import {
  AdminUserRole,
  AdminUserStatus,
  AdminDeviceStatus,
  AdminVehicleStatus,
  AdminOperationStatus,
  AdminTenantStatus,
} from './types/admin.enums';
import {
  AdminUserFilterInput,
  AdminCreateUserInput,
  AdminUpdateUserInput,
  AdminTenantFilterInput,
  AdminCreateTenantInput,
  AdminUpdateTenantInput,
  AdminOperationFilterInput,
  AdminCreateOperationInput,
  AdminUpdateOperationInput,
  AdminVehicleFilterInput,
  AdminCreateVehicleInput,
  AdminUpdateVehicleInput,
  AdminDeviceFilterInput,
  AdminCreateDeviceInput,
  AdminUpdateDeviceInput,
} from './types/admin.inputs';

interface PaginationOptions {
  page: number;
  limit: number;
}

interface PageInfo {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  startCursor: string | null;
  endCursor: string | null;
  totalCount: number;
}

function mapUserRole(role: AdminUserRole): UserRole {
  const mapping: Record<AdminUserRole, UserRole> = {
    [AdminUserRole.SUPER_ADMIN]: UserRole.SUPER_ADMIN,
    [AdminUserRole.OWNER]: UserRole.OWNER,
    [AdminUserRole.ADMIN]: UserRole.ADMIN,
    [AdminUserRole.OPERATOR]: UserRole.OPERATOR,
    [AdminUserRole.VIEWER]: UserRole.VIEWER,
  };
  return mapping[role];
}

function mapUserStatus(status: AdminUserStatus): UserStatus {
  const mapping: Record<AdminUserStatus, UserStatus> = {
    [AdminUserStatus.ACTIVE]: UserStatus.ACTIVE,
    [AdminUserStatus.INACTIVE]: UserStatus.INACTIVE,
    [AdminUserStatus.INVITED]: UserStatus.INVITED,
  };
  return mapping[status];
}

function mapDeviceStatus(status: AdminDeviceStatus): DeviceRegistrationStatus {
  const mapping: Record<AdminDeviceStatus, DeviceRegistrationStatus> = {
    [AdminDeviceStatus.PENDING]: DeviceRegistrationStatus.PENDING,
    [AdminDeviceStatus.ACTIVE]: DeviceRegistrationStatus.ACTIVE,
    [AdminDeviceStatus.SUSPENDED]: DeviceRegistrationStatus.SUSPENDED,
    [AdminDeviceStatus.DECOMMISSIONED]: DeviceRegistrationStatus.DECOMMISSIONED,
  };
  return mapping[status];
}

function mapVehicleStatus(status: AdminVehicleStatus): VehicleStatus {
  const mapping: Record<AdminVehicleStatus, VehicleStatus> = {
    [AdminVehicleStatus.ACTIVE]: VehicleStatus.ACTIVE,
    [AdminVehicleStatus.MAINTENANCE]: VehicleStatus.MAINTENANCE,
    [AdminVehicleStatus.INACTIVE]: VehicleStatus.INACTIVE,
  };
  return mapping[status];
}

function mapOperationStatus(status: AdminOperationStatus): OperationStatus {
  const mapping: Record<AdminOperationStatus, OperationStatus> = {
    [AdminOperationStatus.ACTIVE]: OperationStatus.ACTIVE,
    [AdminOperationStatus.INACTIVE]: OperationStatus.INACTIVE,
  };
  return mapping[status];
}

function mapTenantStatus(status: AdminTenantStatus): TenantStatus {
  const mapping: Record<AdminTenantStatus, TenantStatus> = {
    [AdminTenantStatus.ACTIVE]: TenantStatus.ACTIVE,
    [AdminTenantStatus.SUSPENDED]: TenantStatus.SUSPENDED,
    [AdminTenantStatus.CANCELLED]: TenantStatus.CANCELLED,
  };
  return mapping[status];
}

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User) private readonly userRepo: Repository<User>,
    @InjectRepository(Tenant) private readonly tenantRepo: Repository<Tenant>,
    @InjectRepository(Operation) private readonly operationRepo: Repository<Operation>,
    @InjectRepository(Vehicle) private readonly vehicleRepo: Repository<Vehicle>,
    @InjectRepository(Device) private readonly deviceRepo: Repository<Device>,
  ) {}

  // ==================== USER ADMIN ====================

  async findAllUsers(filter?: AdminUserFilterInput, pagination?: PaginationOptions): Promise<{ items: User[]; pageInfo: PageInfo }> {
    this.ensureSuperAdmin();

    const qb = this.userRepo.createQueryBuilder('u')
      .leftJoinAndSelect('u.tenant', 'tenant')
      .leftJoinAndSelect('u.operations', 'operations');

    if (filter?.role) {
      qb.andWhere('u.role = :role', { role: filter.role });
    }

    if (filter?.status) {
      qb.andWhere('u.status = :status', { status: filter.status });
    }

    if (filter?.tenantId) {
      qb.andWhere('u.tenant_id = :tenantId', { tenantId: filter.tenantId });
    }

    if (filter?.search) {
      qb.andWhere('(u.name ILIKE :search OR u.email ILIKE :search)', {
        search: `%${filter.search}%`,
      });
    }

    const page = pagination?.page ?? 1;
    const limit = pagination?.limit ?? 20;
    const skip = (page - 1) * limit;

    const [items, totalCount] = await qb
      .skip(skip)
      .take(limit)
      .orderBy('u.createdAt', 'DESC')
      .getManyAndCount();

    const pageInfo: PageInfo = {
      hasNextPage: skip + items.length < totalCount,
      hasPreviousPage: page > 1,
      startCursor: items.length > 0 ? String(items[0].id) : null,
      endCursor: items.length > 0 ? String(items[items.length - 1].id) : null,
      totalCount,
    };

    return { items, pageInfo };
  }

  async findUserById(id: number): Promise<User> {
    this.ensureSuperAdmin();

    const user = await this.userRepo.findOne({
      where: { id },
      relations: ['tenant', 'operations'],
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async createUser(input: AdminCreateUserInput): Promise<User> {
    this.ensureSuperAdmin();

    // Check if email already exists
    const existingUser = await this.userRepo.findOne({ where: { email: input.email } });
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    // Validate tenant if provided
    if (input.tenantId) {
      const tenant = await this.tenantRepo.findOne({ where: { id: input.tenantId } });
      if (!tenant) {
        throw new NotFoundException('Tenant not found');
      }
    }

    const passwordHash = await hash(input.password, 10);

    const user = this.userRepo.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: mapUserRole(input.role),
      tenantId: input.tenantId ?? null,
      phone: input.phone ?? null,
      avatar: input.avatar ?? null,
      status: UserStatus.ACTIVE,
      preferences: null,
    });

    return this.userRepo.save(user);
  }

  async updateUser(id: number, input: AdminUpdateUserInput): Promise<User> {
    this.ensureSuperAdmin();

    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    // Validate tenant if provided
    if (input.tenantId !== undefined) {
      if (input.tenantId) {
        const tenant = await this.tenantRepo.findOne({ where: { id: input.tenantId } });
        if (!tenant) {
          throw new NotFoundException('Tenant not found');
        }
      }
      user.tenantId = input.tenantId ?? null;
    }

    if (input.name !== undefined) user.name = input.name;
    if (input.email !== undefined) user.email = input.email;
    if (input.role !== undefined) user.role = mapUserRole(input.role);
    if (input.status !== undefined) user.status = mapUserStatus(input.status);
    if (input.phone !== undefined) user.phone = input.phone ?? null;
    if (input.avatar !== undefined) user.avatar = input.avatar ?? null;

    return this.userRepo.save(user);
  }

  async deactivateUser(id: number): Promise<User> {
    this.ensureSuperAdmin();

    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.status = UserStatus.INACTIVE;
    return this.userRepo.save(user);
  }

  async activateUser(id: number): Promise<User> {
    this.ensureSuperAdmin();

    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.status = UserStatus.ACTIVE;
    return this.userRepo.save(user);
  }

  async resetPassword(id: number, newPassword: string): Promise<User> {
    this.ensureSuperAdmin();

    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.passwordHash = await hash(newPassword, 10);
    return this.userRepo.save(user);
  }

  async inviteUser(input: AdminCreateUserInput): Promise<User> {
    this.ensureSuperAdmin();

    // Check if email already exists
    const existingUser = await this.userRepo.findOne({ where: { email: input.email } });
    if (existingUser) {
      throw new ConflictException('User with this email already exists');
    }

    // Validate tenant if provided
    if (input.tenantId) {
      const tenant = await this.tenantRepo.findOne({ where: { id: input.tenantId } });
      if (!tenant) {
        throw new NotFoundException('Tenant not found');
      }
    }

    // Generate a temporary password
    const tempPassword = Math.random().toString(36).slice(-10);
    const passwordHash = await hash(tempPassword, 10);

    const user = this.userRepo.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: mapUserRole(input.role),
      tenantId: input.tenantId ?? null,
      phone: input.phone ?? null,
      avatar: input.avatar ?? null,
      status: UserStatus.INVITED,
      preferences: null,
    });

    // TODO: Send invitation email

    return this.userRepo.save(user);
  }

  // ==================== TENANT ADMIN ====================

  async findAllTenants(filter?: AdminTenantFilterInput): Promise<Tenant[]> {
    this.ensureSuperAdmin();

    const qb = this.tenantRepo.createQueryBuilder('t');

    if (filter?.status) {
      qb.andWhere('t.status = :status', { status: filter.status });
    }

    if (filter?.search) {
      qb.andWhere('(t.name ILIKE :search OR t.cnpj ILIKE :search OR t.email ILIKE :search)', {
        search: `%${filter.search}%`,
      });
    }

    return qb.orderBy('t.createdAt', 'DESC').getMany();
  }

  async findTenantById(id: number): Promise<Tenant> {
    this.ensureSuperAdmin();

    const tenant = await this.tenantRepo.findOne({
      where: { id },
      relations: ['users', 'operations', 'devices'],
    });

    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    return tenant;
  }

  async createTenant(input: AdminCreateTenantInput): Promise<Tenant> {
    this.ensureSuperAdmin();

    // Check if CNPJ already exists (if provided)
    if (input.cnpj) {
      const existingTenant = await this.tenantRepo.findOne({ where: { cnpj: input.cnpj } });
      if (existingTenant) {
        throw new ConflictException('Tenant with this CNPJ already exists');
      }
    }

    const tenant = this.tenantRepo.create({
      name: input.name,
      cnpj: input.cnpj ?? null,
      email: input.email ?? null,
      phone: input.phone ?? null,
      logo: input.logo ?? null,
      settings: input.settings ? JSON.parse(input.settings) : null,
      status: TenantStatus.ACTIVE,
    });

    return this.tenantRepo.save(tenant);
  }

  async updateTenant(id: number, input: AdminUpdateTenantInput): Promise<Tenant> {
    this.ensureSuperAdmin();

    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    if (input.name !== undefined) tenant.name = input.name;
    if (input.email !== undefined) tenant.email = input.email;
    if (input.phone !== undefined) tenant.phone = input.phone ?? null;
    if (input.logo !== undefined) tenant.logo = input.logo ?? null;
    if (input.status !== undefined) tenant.status = mapTenantStatus(input.status);
    if (input.settings !== undefined) {
      tenant.settings = input.settings ? JSON.parse(input.settings) : null;
    }

    return this.tenantRepo.save(tenant);
  }

  async deactivateTenant(id: number): Promise<Tenant> {
    this.ensureSuperAdmin();

    const tenant = await this.tenantRepo.findOne({ where: { id } });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    tenant.status = TenantStatus.SUSPENDED;
    return this.tenantRepo.save(tenant);
  }

  // ==================== OPERATION ADMIN ====================

  async findAllOperations(filter?: AdminOperationFilterInput, pagination?: PaginationOptions): Promise<{ items: Operation[]; pageInfo: PageInfo }> {
    this.ensureSuperAdmin();

    const qb = this.operationRepo.createQueryBuilder('o')
      .leftJoinAndSelect('o.tenant', 'tenant')
      .where('o.deleted_at IS NULL');

    if (filter?.status) {
      qb.andWhere('o.status = :status', { status: filter.status });
    }

    if (filter?.tenantId) {
      qb.andWhere('o.tenant_id = :tenantId', { tenantId: filter.tenantId });
    }

    if (filter?.search) {
      qb.andWhere('o.name ILIKE :search', { search: `%${filter.search}%` });
    }

    const page = pagination?.page ?? 1;
    const limit = pagination?.limit ?? 20;
    const skip = (page - 1) * limit;

    const [items, totalCount] = await qb
      .skip(skip)
      .take(limit)
      .orderBy('o.createdAt', 'DESC')
      .getManyAndCount();

    const pageInfo: PageInfo = {
      hasNextPage: skip + items.length < totalCount,
      hasPreviousPage: page > 1,
      startCursor: items.length > 0 ? String(items[0].id) : null,
      endCursor: items.length > 0 ? String(items[items.length - 1].id) : null,
      totalCount,
    };

    return { items, pageInfo };
  }

  async findOperationById(id: number): Promise<Operation> {
    this.ensureSuperAdmin();

    const operation = await this.operationRepo.findOne({
      where: { id, deletedAt: IsNull() },
      relations: ['tenant', 'vehicles', 'users'],
    });

    if (!operation) {
      throw new NotFoundException('Operation not found');
    }

    return operation;
  }

  async createOperation(input: AdminCreateOperationInput): Promise<Operation> {
    this.ensureSuperAdmin();

    // Validate tenant
    const tenant = await this.tenantRepo.findOne({ where: { id: input.tenantId } });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    const operation = this.operationRepo.create({
      tenantId: input.tenantId,
      name: input.name,
      type: input.type as OperationType,
      address: input.address ?? null,
      timezone: input.timezone,
      status: input.status ? mapOperationStatus(input.status) : OperationStatus.ACTIVE,
      centerPoint: input.centerPoint ? JSON.parse(input.centerPoint) : null,
      area: input.area ? JSON.parse(input.area) : null,
      settings: input.settings ? JSON.parse(input.settings) : null,
      contractId: null,
    });

    return this.operationRepo.save(operation);
  }

  async updateOperation(id: number, input: AdminUpdateOperationInput): Promise<Operation> {
    this.ensureSuperAdmin();

    const operation = await this.operationRepo.findOne({
      where: { id, deletedAt: IsNull() },
    });

    if (!operation) {
      throw new NotFoundException('Operation not found');
    }

    if (input.name !== undefined) operation.name = input.name;
    if (input.type !== undefined) operation.type = input.type as OperationType;
    if (input.address !== undefined) operation.address = input.address ?? null;
    if (input.timezone !== undefined) operation.timezone = input.timezone;
    if (input.status !== undefined) operation.status = mapOperationStatus(input.status);
    if (input.centerPoint !== undefined) {
      operation.centerPoint = input.centerPoint ? JSON.parse(input.centerPoint) : null;
    }
    if (input.area !== undefined) {
      operation.area = input.area ? JSON.parse(input.area) : null;
    }
    if (input.settings !== undefined) {
      operation.settings = input.settings ? JSON.parse(input.settings) : null;
    }

    return this.operationRepo.save(operation);
  }

  async deleteOperation(id: number): Promise<boolean> {
    this.ensureSuperAdmin();

    const operation = await this.operationRepo.findOne({
      where: { id, deletedAt: IsNull() },
      relations: ['vehicles'],
    });

    if (!operation) {
      throw new NotFoundException('Operation not found');
    }

    // Check for active vehicles
    const activeVehicles = operation.vehicles?.filter(v => v.status === VehicleStatus.ACTIVE);
    if (activeVehicles && activeVehicles.length > 0) {
      throw new BadRequestException(`Cannot delete operation with ${activeVehicles.length} active vehicle(s)`);
    }

    // Soft delete
    operation.deletedAt = new Date();
    await this.operationRepo.save(operation);

    return true;
  }

  async assignTenantToOperation(operationId: number, tenantId: number): Promise<Operation> {
    this.ensureSuperAdmin();

    const operation = await this.operationRepo.findOne({
      where: { id: operationId, deletedAt: IsNull() },
    });

    if (!operation) {
      throw new NotFoundException('Operation not found');
    }

    const tenant = await this.tenantRepo.findOne({ where: { id: tenantId } });
    if (!tenant) {
      throw new NotFoundException('Tenant not found');
    }

    operation.tenantId = tenantId;
    return this.operationRepo.save(operation);
  }

  // ==================== VEHICLE ADMIN ====================

  async findAllVehicles(filter?: AdminVehicleFilterInput, pagination?: PaginationOptions): Promise<{ items: Vehicle[]; pageInfo: PageInfo }> {
    this.ensureSuperAdmin();

    const qb = this.vehicleRepo.createQueryBuilder('v')
      .leftJoinAndSelect('v.operation', 'operation')
      .leftJoinAndSelect('v.currentDevice', 'device');

    if (filter?.status) {
      qb.andWhere('v.status = :status', { status: filter.status });
    }

    if (filter?.operationId) {
      qb.andWhere('v.operation_id = :operationId', { operationId: filter.operationId });
    }

    if (filter?.tenantId) {
      qb.innerJoin('v.operation', 'op', 'op.tenant_id = :tenantId', { tenantId: filter.tenantId });
    }

    if (filter?.search) {
      qb.andWhere('(v.plate ILIKE :search OR v.model ILIKE :search)', {
        search: `%${filter.search}%`,
      });
    }

    if (filter?.plate) {
      qb.andWhere('v.plate ILIKE :plate', { plate: `%${filter.plate}%` });
    }

    if (filter?.model) {
      qb.andWhere('v.model ILIKE :model', { model: `%${filter.model}%` });
    }

    if (filter?.type) {
      qb.andWhere('v.type = :type', { type: filter.type });
    }

    const page = pagination?.page ?? 1;
    const limit = pagination?.limit ?? 20;
    const skip = (page - 1) * limit;

    const [items, totalCount] = await qb
      .skip(skip)
      .take(limit)
      .orderBy('v.createdAt', 'DESC')
      .getManyAndCount();

    const pageInfo: PageInfo = {
      hasNextPage: skip + items.length < totalCount,
      hasPreviousPage: page > 1,
      startCursor: items.length > 0 ? String(items[0].id) : null,
      endCursor: items.length > 0 ? String(items[items.length - 1].id) : null,
      totalCount,
    };

    return { items, pageInfo };
  }

  async findVehicleById(id: number): Promise<Vehicle> {
    this.ensureSuperAdmin();

    const vehicle = await this.vehicleRepo.findOne({
      where: { id },
      relations: ['operation', 'currentDevice'],
    });

    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    return vehicle;
  }

  async createVehicle(input: AdminCreateVehicleInput): Promise<Vehicle> {
    this.ensureSuperAdmin();

    // Validate operation
    const operation = await this.operationRepo.findOne({
      where: { id: input.operationId, deletedAt: IsNull() },
    });
    if (!operation) {
      throw new NotFoundException('Operation not found');
    }

    const vehicle = this.vehicleRepo.create({
      operationId: input.operationId,
      plate: input.plate,
      model: input.model ?? null,
      year: input.year ?? null,
      type: (input.type as VehicleType) ?? VehicleType.OTHER,
      color: input.color ?? null,
      chassis: input.chassis ?? null,
      status: input.status ? mapVehicleStatus(input.status) : VehicleStatus.ACTIVE,
      currentDeviceId: null,
    });

    return this.vehicleRepo.save(vehicle);
  }

  async updateVehicle(id: number, input: AdminUpdateVehicleInput): Promise<Vehicle> {
    this.ensureSuperAdmin();

    const vehicle = await this.vehicleRepo.findOne({ where: { id } });
    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    // Validate operation if provided
    if (input.operationId !== undefined) {
      const operation = await this.operationRepo.findOne({
        where: { id: input.operationId, deletedAt: IsNull() },
      });
      if (!operation) {
        throw new NotFoundException('Operation not found');
      }
      vehicle.operationId = input.operationId;
    }

    if (input.plate !== undefined) vehicle.plate = input.plate;
    if (input.model !== undefined) vehicle.model = input.model ?? null;
    if (input.year !== undefined) vehicle.year = input.year ?? null;
    if (input.type !== undefined) vehicle.type = input.type as VehicleType;
    if (input.color !== undefined) vehicle.color = input.color ?? null;
    if (input.chassis !== undefined) vehicle.chassis = input.chassis ?? null;
    if (input.status !== undefined) vehicle.status = mapVehicleStatus(input.status);

    return this.vehicleRepo.save(vehicle);
  }

  async deleteVehicle(id: number): Promise<boolean> {
    this.ensureSuperAdmin();

    const vehicle = await this.vehicleRepo.findOne({ where: { id } });
    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    await this.vehicleRepo.remove(vehicle);
    return true;
  }

  async bulkUpdateVehicleStatus(vehicleIds: number[], newStatus: AdminVehicleStatus): Promise<{ success: boolean; processedCount: number; successCount: number; errors: string[] }> {
    this.ensureSuperAdmin();

    const errors: string[] = [];
    let successCount = 0;

    for (const vehicleId of vehicleIds) {
      try {
        const vehicle = await this.vehicleRepo.findOne({ where: { id: vehicleId } });
        if (!vehicle) {
          errors.push(`Vehicle ${vehicleId} not found`);
          continue;
        }

        vehicle.status = mapVehicleStatus(newStatus);
        await this.vehicleRepo.save(vehicle);
        successCount++;
      } catch (error) {
        errors.push(`Failed to update vehicle ${vehicleId}: ${(error as Error).message}`);
      }
    }

    return {
      success: errors.length === 0,
      processedCount: vehicleIds.length,
      successCount,
      errors,
    };
  }

  async transferVehicleToOperation(vehicleId: number, targetOperationId: number): Promise<Vehicle> {
    this.ensureSuperAdmin();

    const vehicle = await this.vehicleRepo.findOne({ where: { id: vehicleId } });
    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    const operation = await this.operationRepo.findOne({
      where: { id: targetOperationId, deletedAt: IsNull() },
    });
    if (!operation) {
      throw new NotFoundException('Target operation not found');
    }

    vehicle.operationId = targetOperationId;
    return this.vehicleRepo.save(vehicle);
  }

  // ==================== DEVICE ADMIN ====================

  async findAllDevices(filter?: AdminDeviceFilterInput, pagination?: PaginationOptions): Promise<{ items: Device[]; pageInfo: PageInfo }> {
    this.ensureSuperAdmin();

    const qb = this.deviceRepo.createQueryBuilder('d')
      .leftJoinAndSelect('d.tenant', 'tenant');

    if (filter?.registrationStatus) {
      qb.andWhere('d.registration_status = :status', { status: filter.registrationStatus });
    }

    if (filter?.tenantId) {
      qb.andWhere('d.tenant_id = :tenantId', { tenantId: filter.tenantId });
    }

    if (filter?.isActive !== undefined) {
      qb.andWhere('d.is_active = :isActive', { isActive: filter.isActive });
    }

    if (filter?.search) {
      qb.andWhere('d.imei ILIKE :search', { search: `%${filter.search}%` });
    }

    if (filter?.imei) {
      qb.andWhere('d.imei ILIKE :imei', { imei: `%${filter.imei}%` });
    }

    const page = pagination?.page ?? 1;
    const limit = pagination?.limit ?? 20;
    const skip = (page - 1) * limit;

    const [items, totalCount] = await qb
      .skip(skip)
      .take(limit)
      .orderBy('d.createdAt', 'DESC')
      .getManyAndCount();

    const pageInfo: PageInfo = {
      hasNextPage: skip + items.length < totalCount,
      hasPreviousPage: page > 1,
      startCursor: items.length > 0 ? String(items[0].id) : null,
      endCursor: items.length > 0 ? String(items[items.length - 1].id) : null,
      totalCount,
    };

    return { items, pageInfo };
  }

  async findDeviceById(id: number): Promise<Device> {
    this.ensureSuperAdmin();

    const device = await this.deviceRepo.findOne({
      where: { id },
      relations: ['tenant'],
    });

    if (!device) {
      throw new NotFoundException('Device not found');
    }

    return device;
  }

  async createDevice(input: AdminCreateDeviceInput): Promise<Device> {
    this.ensureSuperAdmin();

    // Check if IMEI already exists
    const existingDevice = await this.deviceRepo.findOne({ where: { imei: input.imei } });
    if (existingDevice) {
      throw new ConflictException('Device with this IMEI already exists');
    }

    // Validate tenant if provided
    if (input.tenantId) {
      const tenant = await this.tenantRepo.findOne({ where: { id: input.tenantId } });
      if (!tenant) {
        throw new NotFoundException('Tenant not found');
      }
    }

    const now = new Date();
    const device = this.deviceRepo.create({
      imei: input.imei,
      tenantId: input.tenantId ?? null,
      hwVersion: input.hwVersion ?? null,
      fwVersion: input.fwVersion ?? null,
      registrationStatus: DeviceRegistrationStatus.PENDING,
      isActive: true,
      firstSeen: now,
      lastSeen: now,
    });

    return this.deviceRepo.save(device);
  }

  async updateDevice(id: number, input: AdminUpdateDeviceInput): Promise<Device> {
    this.ensureSuperAdmin();

    const device = await this.deviceRepo.findOne({ where: { id } });
    if (!device) {
      throw new NotFoundException('Device not found');
    }

    // Validate tenant if provided
    if (input.tenantId !== undefined) {
      if (input.tenantId) {
        const tenant = await this.tenantRepo.findOne({ where: { id: input.tenantId } });
        if (!tenant) {
          throw new NotFoundException('Tenant not found');
        }
      }
      device.tenantId = input.tenantId ?? null;
    }

    if (input.hwVersion !== undefined) device.hwVersion = input.hwVersion ?? null;
    if (input.fwVersion !== undefined) device.fwVersion = input.fwVersion ?? null;
    if (input.registrationStatus !== undefined) {
      device.registrationStatus = mapDeviceStatus(input.registrationStatus);
    }
    if (input.isActive !== undefined) device.isActive = input.isActive;

    return this.deviceRepo.save(device);
  }

  async activateDevice(deviceId: number, vehicleId: number): Promise<Device> {
    this.ensureSuperAdmin();

    const device = await this.deviceRepo.findOne({ where: { id: deviceId } });
    if (!device) {
      throw new NotFoundException('Device not found');
    }

    const vehicle = await this.vehicleRepo.findOne({ where: { id: vehicleId } });
    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    // Check if vehicle already has a different device
    if (vehicle.currentDeviceId && vehicle.currentDeviceId !== deviceId) {
      throw new BadRequestException('Vehicle already has a different device assigned');
    }

    // Derive tenant from vehicle -> operation -> tenant
    const operation = await this.operationRepo.findOne({ where: { id: vehicle.operationId } });

    // Assign device to vehicle
    vehicle.currentDeviceId = deviceId;
    await this.vehicleRepo.save(vehicle);

    // Activate device and set tenant
    device.isActive = true;
    device.registrationStatus = DeviceRegistrationStatus.ACTIVE;
    if (operation) {
      device.tenantId = operation.tenantId;
    }
    return this.deviceRepo.save(device);
  }

  async deactivateDevice(id: number): Promise<Device> {
    this.ensureSuperAdmin();

    const device = await this.deviceRepo.findOne({ where: { id } });
    if (!device) {
      throw new NotFoundException('Device not found');
    }

    device.isActive = false;
    device.registrationStatus = DeviceRegistrationStatus.SUSPENDED;
    return this.deviceRepo.save(device);
  }

  async assignDeviceToVehicle(deviceId: number, vehicleId?: number): Promise<Device> {
    this.ensureSuperAdmin();

    const device = await this.deviceRepo.findOne({ where: { id: deviceId } });
    if (!device) {
      throw new NotFoundException('Device not found');
    }

    if (vehicleId) {
      const vehicle = await this.vehicleRepo.findOne({ where: { id: vehicleId } });
      if (!vehicle) {
        throw new NotFoundException('Vehicle not found');
      }

      // Check if vehicle already has a different device
      if (vehicle.currentDeviceId && vehicle.currentDeviceId !== deviceId) {
        throw new BadRequestException('Vehicle already has a different device assigned');
      }

      // Unassign device from previous vehicle (if any)
      const previousVehicle = await this.vehicleRepo.findOne({ where: { currentDeviceId: deviceId } });
      if (previousVehicle && previousVehicle.id !== vehicleId) {
        previousVehicle.currentDeviceId = null;
        await this.vehicleRepo.save(previousVehicle);
      }

      // Derive tenant from vehicle -> operation -> tenant
      const operation = await this.operationRepo.findOne({ where: { id: vehicle.operationId } });

      vehicle.currentDeviceId = deviceId;
      await this.vehicleRepo.save(vehicle);

      // Auto-activate when linked to vehicle and set tenant
      device.isActive = true;
      device.registrationStatus = DeviceRegistrationStatus.ACTIVE;
      if (operation) {
        device.tenantId = operation.tenantId;
      }
    } else {
      // Unassign device from any vehicle
      const vehicle = await this.vehicleRepo.findOne({ where: { currentDeviceId: deviceId } });
      if (vehicle) {
        vehicle.currentDeviceId = null;
        await this.vehicleRepo.save(vehicle);
      }

      // Revert to pending when unlinked, clear tenant
      device.registrationStatus = DeviceRegistrationStatus.PENDING;
      device.tenantId = null;
    }

    return this.deviceRepo.save(device);
  }

  // ==================== DASHBOARD STATS ====================

  async getDashboardStats(): Promise<{
    totalTenants: number;
    totalUsers: number;
    totalOperations: number;
    totalVehicles: number;
    totalDevices: number;
  }> {
    this.ensureSuperAdmin();

    const [totalTenants, totalUsers, totalOperations, totalVehicles, totalDevices] =
      await Promise.all([
        this.tenantRepo.count(),
        this.userRepo.count(),
        this.operationRepo.count({ where: { deletedAt: IsNull() } }),
        this.vehicleRepo.count(),
        this.deviceRepo.count(),
      ]);

    return { totalTenants, totalUsers, totalOperations, totalVehicles, totalDevices };
  }

  // ==================== HELPERS ====================

  private ensureSuperAdmin(): void {
    if (!TenantContext.isSuperAdmin()) {
      throw new ForbiddenException('Only SUPER_ADMIN can access admin features');
    }
  }
}

// ConflictException helper class
class ConflictException extends BadRequestException {
  constructor(message: string) {
    super(message);
    this.name = 'ConflictException';
  }
}
