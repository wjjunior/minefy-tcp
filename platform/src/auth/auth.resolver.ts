import {
  Resolver,
  Query,
  Mutation,
  Args,
  ResolveField,
  Parent,
  Context,
} from '@nestjs/graphql';
import { UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtService } from '@nestjs/jwt';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { Public } from './decorators/public.decorator';
import {
  AuthPayload,
  User,
} from './types/auth.types';
import {
  LoginInput,
  RefreshTokenInput,
  ForgotPasswordInput,
  ResetPasswordInput,
  LogoutInput,
} from './types/auth.inputs';
import { User as UserEntity } from '../entities/user.entity';
import { Tenant as TenantEntity } from '../entities/tenant.entity';
import { Operation as OperationEntity } from '../entities/operation.entity';
import { Tenant as TenantGQL } from '../tenants/types/tenant.types';
import { Operation as OperationGQL } from '../operations/types/operation.types';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtPayload } from './jwt.strategy';
import { Logger } from '@nestjs/common';

/**
 * Auth GraphQL Resolver
 *
 * Queries:
 * - me: User! (current authenticated user)
 *
 * Mutations:
 * - login(input: LoginInput!): AuthPayload!
 * - refreshToken(input: RefreshTokenInput!): AuthPayload!
 * - forgotPassword(input: ForgotPasswordInput!): Boolean!
 * - resetPassword(input: ResetPasswordInput!): Boolean!
 * - logout(input: LogoutInput!): Boolean!
 */
@Resolver(() => User)
export class AuthResolver {
  private readonly logger = new Logger(AuthResolver.name);

  constructor(
    private readonly authService: AuthService,
    private readonly jwtService: JwtService,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(TenantEntity)
    private readonly tenantRepo: Repository<TenantEntity>,
    @InjectRepository(OperationEntity)
    private readonly operationRepo: Repository<OperationEntity>,
  ) {}

  /**
   * Query: Get current authenticated user
   */
  @Query(() => User, { name: 'me' })
  @UseGuards(JwtAuthGuard)
  async me(@Context() context: any): Promise<UserEntity> {
    const req = context.req as Request & { user: JwtPayload };
    const userId = req.user.sub;
    const user = await this.userRepo.findOne({
      where: { id: userId },
      relations: ['tenant', 'operations'],
    });
    if (!user) {
      this.logger.error(`Authenticated user not found [userId=${userId}]`);
      throw new Error('User not found');
    }
    return user;
  }

  /**
   * Mutation: Login with email/password
   * Public endpoint
   */
  @Mutation(() => AuthPayload)
  @Public()
  async login(@Args('input') input: LoginInput): Promise<AuthPayload> {
    const authResponse = await this.authService.login({
      email: input.email,
      password: input.password,
    });
    const user = await this.userRepo.findOne({
      where: { email: input.email },
      relations: ['tenant', 'operations'],
    });
    if (!user) {
      throw new Error('User not found after login');
    }
    return {
      accessToken: authResponse.accessToken,
      refreshToken: authResponse.refreshToken,
      user,
      expiresIn: authResponse.expiresIn,
    };
  }

  /**
   * Mutation: Refresh access token using refresh token
   * Public endpoint
   */
  @Mutation(() => AuthPayload)
  @Public()
  async refreshToken(@Args('input') input: RefreshTokenInput): Promise<AuthPayload> {
    const authResponse = await this.authService.refresh(input.token);
    // Decode access token to get userId
    const payload = this.jwtService.decode(authResponse.accessToken) as JwtPayload;
    if (!payload || !payload.sub) {
      throw new Error('Invalid token payload');
    }
    const user = await this.userRepo.findOne({
      where: { id: payload.sub },
      relations: ['tenant', 'operations'],
    });
    if (!user) {
      throw new Error('User not found after refresh');
    }
    return {
      accessToken: authResponse.accessToken,
      refreshToken: authResponse.refreshToken,
      user,
      expiresIn: authResponse.expiresIn,
    };
  }

  /**
   * Mutation: Request password reset email
   * Public endpoint
   */
  @Mutation(() => Boolean)
  @Public()
  async forgotPassword(@Args('input') input: ForgotPasswordInput): Promise<boolean> {
    return this.authService.forgotPassword(input.email);
  }

  /**
   * Mutation: Reset password with token
   * Public endpoint
   */
  @Mutation(() => Boolean)
  @Public()
  async resetPassword(@Args('input') input: ResetPasswordInput): Promise<boolean> {
    return this.authService.resetPassword(input.token, input.password);
  }

  /**
   * Mutation: Logout (invalidate refresh token)
   * Require authentication
   */
  @Mutation(() => Boolean)
  @UseGuards(JwtAuthGuard)
  async logout(
    @Args('input') input: LogoutInput,
    @Context() context: any,
  ): Promise<boolean> {
    const req = context.req as Request & { user: JwtPayload };
    const userId = req.user.sub;
    // TODO: implementar invalidar refresh token (adicionar a uma blacklist)
    this.logger.log(`User logout [userId=${userId}, allDevices=${input.allDevices}]`);
    return true;
  }

  /**
   * Field Resolver: tenant do usuário
   */
  @ResolveField(() => TenantGQL, { nullable: true })
  async tenant(@Parent() user: UserEntity): Promise<TenantEntity | null> {
    if (!user.tenantId) return null;
    return this.tenantRepo.findOne({ where: { id: user.tenantId } });
  }

  /**
   * Field Resolver: operations do usuário
   */
  @ResolveField(() => [OperationGQL])
  async operations(@Parent() user: UserEntity): Promise<OperationEntity[]> {
    // Carregar relações já foram carregadas na query principal? Vamos garantir.
    if (user.operations && Array.isArray(user.operations)) {
      return user.operations;
    }
    const userWithOps = await this.userRepo.findOne({
      where: { id: user.id },
      relations: ['operations'],
    });
    return userWithOps?.operations || [];
  }
}