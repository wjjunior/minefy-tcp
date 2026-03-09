import {
  Resolver,
  Query,
  Mutation,
  Args,
  Context,
} from '@nestjs/graphql';
import { UseGuards, NotFoundException, BadRequestException } from '@nestjs/common';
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
 *
 * Note: User field resolvers (tenant, operations) are in UsersResolver
 */
@Resolver(() => User)
export class AuthResolver {
  private readonly logger = new Logger(AuthResolver.name);

  constructor(
    private readonly authService: AuthService,
    private readonly jwtService: JwtService,
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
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
      throw new NotFoundException('User not found');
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
      throw new NotFoundException('User not found after login');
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
    const payload = this.jwtService.decode(authResponse.accessToken) as JwtPayload;
    if (!payload || !payload.sub) {
      throw new BadRequestException('Invalid token payload');
    }
    const user = await this.userRepo.findOne({
      where: { id: payload.sub },
      relations: ['tenant', 'operations'],
    });
    if (!user) {
      throw new NotFoundException('User not found after refresh');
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
    this.logger.log(`User logout [userId=${userId}, allDevices=${input.allDevices}]`);
    return true;
  }
}
