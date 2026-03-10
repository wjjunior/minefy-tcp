import {
  Resolver,
  Query,
  Mutation,
  Args,
  ID,
  ResolveField,
  Parent,
} from '@nestjs/graphql';
import { UseGuards, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { UsersService } from './users.service';
import { User } from './types/user.types';
import { Tenant as TenantGQL } from '../tenants/types/tenant.types';
import { Operation as OperationGQL } from '../operations/types/operation.types';
import { Operation } from '../entities/operation.entity';
import {
  InviteUserInput,
  UpdateUserInput,
  UserFilter,
  AssignOperationsToUserInput,
} from './types/user.inputs';
import { User as UserEntity, UserStatus } from '../entities/user.entity';
import { Roles } from '../common/rbac/roles.decorator';
import { UserRole } from '../entities/user.entity';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/jwt.strategy';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Logger } from '@nestjs/common';
import { TenantLoader } from '../graphql/loaders/tenant.loader';
import { OperationLoader } from '../graphql/loaders/operation.loader';

/**
 * Users GraphQL Resolver
 *
 * Queries:
 * - users(filter: UserFilter): [User!]!
 * - user(id: ID!): User
 *
 * Mutations:
 * - inviteUser(input: InviteUserInput!): User!
 * - updateUser(id: ID!, input: UpdateUserInput!): User!
 * - deactivateUser(id: ID!): User!
 * - assignOperationsToUser(input: AssignOperationsToUserInput!): User!
 */
@UseGuards(JwtAuthGuard)
@Resolver(() => User)
export class UsersResolver {
  private readonly logger = new Logger(UsersResolver.name);

  constructor(
    private readonly usersService: UsersService,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    private readonly tenantLoader: TenantLoader,
    private readonly operationLoader: OperationLoader,
  ) {}

  /**
   * Query: Get users for current tenant (filtered)
   * Accessible by: owner, admin (viewer/operator maybe not)
   */
  @Query(() => [User], { name: 'users' })
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async getUsers(
    @Args('filter', { type: () => UserFilter, nullable: true }) filter?: UserFilter,
    @CurrentUser() caller?: JwtPayload,
  ): Promise<UserEntity[]> {
    // Filtra por tenant do JWT (exceto Super Admin)
    const qb = this.userRepo.createQueryBuilder('u');
    if (caller && caller.role !== UserRole.SUPER_ADMIN) {
      qb.andWhere('u.tenant_id = :tenantId', { tenantId: caller.tenantId });
    }
    if (filter) {
      if (filter.role) qb.andWhere('u.role = :role', { role: filter.role });
      if (filter.status) qb.andWhere('u.status = :status', { status: filter.status });
      if (filter.search) {
        qb.andWhere('(u.name ILIKE :search OR u.email ILIKE :search)', {
          search: `%${filter.search}%`,
        });
      }
    }
    // Removemos o leftJoinAndSelect pois agora usamos DataLoaders
    return qb.getMany();
  }

  /**
   * Query: Get a single user by ID
   * Accessible by: owner, admin (or self?)
   */
  @Query(() => User, { name: 'user', nullable: true })
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async getUser(
    @Args('id', { type: () => ID }) id: number,
    @CurrentUser() caller?: JwtPayload,
  ): Promise<UserEntity> {
    const user = await this.userRepo.findOne({
      where: { id },
    });
    if (!user) throw new NotFoundException('User not found');
    // Validar tenant (exceto super admin)
    if (caller && caller.role !== UserRole.SUPER_ADMIN && user.tenantId !== caller.tenantId) {
      throw new ForbiddenException('Access denied');
    }
    return user;
  }

  /**
   * Mutation: Invite a new user (creates with invited status)
   * Accessible by: owner, admin
   * Generates invite token and sends email
   */
  @Mutation(() => User, { name: 'inviteUser' })
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async inviteUser(
    @Args('input') input: InviteUserInput,
    @CurrentUser() caller: JwtPayload,
  ): Promise<UserEntity> {
    const dto = {
      name: input.name,
      email: input.email,
      password: randomUUID(), // Senha temporária, será trocada no aceite
      role: input.role,
      phone: input.phone,
    };

    // TODO: Pegar baseUrl do config
    const baseUrl = process.env.APP_BASE_URL || 'http://localhost:3000';

    const result = await this.usersService.inviteUser(dto, caller, baseUrl);
    return result.user;
  }

  /**
   * Mutation: Update user details
   * Accessible by: owner, admin
   */
  @Mutation(() => User, { name: 'updateUser' })
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async updateUser(
    @Args('id', { type: () => ID }) id: number,
    @Args('input') input: UpdateUserInput,
    @CurrentUser() caller: JwtPayload,
  ): Promise<UserEntity> {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    // Validar tenant
    if (caller.role !== UserRole.SUPER_ADMIN && user.tenantId !== caller.tenantId) {
      throw new ForbiddenException('Access denied');
    }
    // Atualizar campos permitidos
    if (input.name !== undefined) user.name = input.name;
    if (input.role !== undefined) user.role = input.role;
    if (input.phone !== undefined) user.phone = input.phone;
    if (input.avatar !== undefined) user.avatar = input.avatar;
    if (input.status !== undefined) user.status = input.status;
    await this.userRepo.save(user);
    return user;
  }

  /**
   * Mutation: Deactivate user (soft delete)
   * Accessible by: owner, admin
   */
  @Mutation(() => User, { name: 'deactivateUser' })
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async deactivateUser(
    @Args('id', { type: () => ID }) id: number,
    @CurrentUser() caller: JwtPayload,
  ): Promise<UserEntity> {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    if (caller.role !== UserRole.SUPER_ADMIN && user.tenantId !== caller.tenantId) {
      throw new ForbiddenException('Access denied');
    }
    user.status = UserStatus.INACTIVE;
    await this.userRepo.save(user);
    return user;
  }

  /**
   * Mutation: Assign operations to user
   * Accessible by: owner, admin
   */
  @Mutation(() => User, { name: 'assignOperationsToUser' })
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  async assignOperationsToUser(
    @Args('input') input: AssignOperationsToUserInput,
    @CurrentUser() caller: JwtPayload,
  ): Promise<UserEntity> {
    const user = await this.userRepo.findOne({
      where: { id: input.userId },
      relations: ['operations'],
    });
    if (!user) throw new NotFoundException('User not found');
    if (caller.role !== UserRole.SUPER_ADMIN && user.tenantId !== caller.tenantId) {
      throw new ForbiddenException('Access denied');
    }
    // Buscar operações que pertencem ao mesmo tenant usando DataLoader
    const operations = await this.operationLoader.loadMany(input.operationIds);
    // Filtrar operações válidas (não null e não Error)
    let allowedOperations = operations.filter((op): op is Operation => 
      op !== null && !(op instanceof Error)
    );
    if (caller.role !== UserRole.SUPER_ADMIN) {
      allowedOperations = allowedOperations.filter(op => op.tenantId === caller.tenantId);
    }
    user.operations = allowedOperations;
    await this.userRepo.save(user);
    return user;
  }

  /**
   * Field Resolver: tenant do usuário
   * Uses DataLoader to batch and cache queries
   */
  @ResolveField(() => TenantGQL, { nullable: true })
  async tenant(@Parent() user: UserEntity) {
    if (!user.tenantId) return null;
    if (user.tenant) return user.tenant;
    
    this.logger.debug(`Resolving tenant for user ${user.id} using DataLoader`);
    return this.tenantLoader.load(user.tenantId);
  }

  /**
   * Field Resolver: operations do usuário
   * Uses DataLoader to batch and cache queries
   */
  @ResolveField(() => [OperationGQL])
  async operations(@Parent() user: UserEntity) {
    if (user.operations && Array.isArray(user.operations)) {
      return user.operations;
    }
    
    // Buscar o usuário com suas operações
    this.logger.debug(`Resolving operations for user ${user.id}`);
    const userWithOps = await this.userRepo.findOne({
      where: { id: user.id },
      relations: ['operations'],
    });
    return userWithOps?.operations || [];
  }
}
