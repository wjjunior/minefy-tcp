import { Test, TestingModule } from '@nestjs/testing';
import { AuthResolver } from '../auth.resolver';
import { AuthService } from '../auth.service';
import { JwtService } from '@nestjs/jwt';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../../entities/user.entity';
import { Tenant } from '../../entities/tenant.entity';
import { Operation } from '../../entities/operation.entity';
import { JwtPayload } from '../jwt.strategy';
import { UserRole, UserStatus } from '../../entities/user.entity';

// Mock decorators and guards
jest.mock('../jwt-auth.guard', () => ({
  JwtAuthGuard: class JwtAuthGuard {
    canActivate = jest.fn().mockReturnValue(true);
  },
}));

jest.mock('../decorators/public.decorator', () => ({
  Public: () => jest.fn(),
}));

describe('AuthResolver', () => {
  let resolver: AuthResolver;
  let authService: AuthService;
  let userRepo: Repository<User>;

  const mockUser: User = {
    id: 1,
    tenantId: 1,
    name: 'Test User',
    email: 'test@example.com',
    passwordHash: 'hashed',
    role: UserRole.ADMIN,
    phone: null,
    avatar: null,
    status: UserStatus.ACTIVE,
    lastLogin: null,
    preferences: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    tenant: null,
    operations: [],
  };

  const mockAuthResponse = {
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    expiresIn: 900,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthResolver,
        {
          provide: AuthService,
          useValue: {
            login: jest.fn().mockResolvedValue(mockAuthResponse),
            refresh: jest.fn().mockResolvedValue(mockAuthResponse),
          },
        },
        {
          provide: JwtService,
          useValue: {
            decode: jest.fn().mockReturnValue({ sub: 1 } as JwtPayload),
          },
        },
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: jest.fn().mockResolvedValue(mockUser),
          },
        },
        {
          provide: getRepositoryToken(Tenant),
          useValue: {
            findOne: jest.fn().mockResolvedValue({ id: 1, name: 'Test Tenant' }),
          },
        },
        {
          provide: getRepositoryToken(Operation),
          useValue: {
            findOne: jest.fn().mockResolvedValue(null),
          },
        },
      ],
    }).compile();

    resolver = module.get<AuthResolver>(AuthResolver);
    authService = module.get<AuthService>(AuthService);
    userRepo = module.get<Repository<User>>(getRepositoryToken(User));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('me query', () => {
    it('should return current authenticated user', async () => {
      const context = { req: { user: { sub: 1 } } };
      const result = await resolver.me(context);
      expect(result).toEqual(mockUser);
      expect(userRepo.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: ['tenant', 'operations'],
      });
    });

    it('should throw if user not found', async () => {
      jest.spyOn(userRepo, 'findOne').mockResolvedValueOnce(null);
      const context = { req: { user: { sub: 999 } } };
      await expect(resolver.me(context)).rejects.toThrow('User not found');
    });
  });

  describe('login mutation', () => {
    it('should return AuthPayload with tokens and user', async () => {
      const loginInput = { email: 'test@example.com', password: 'password' };
      const result = await resolver.login(loginInput);
      expect(result).toMatchObject({
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        expiresIn: 900,
        user: mockUser,
      });
      expect(authService.login).toHaveBeenCalledWith(loginInput);
    });
  });

  describe('refreshToken mutation', () => {
    it('should return new AuthPayload', async () => {
      const refreshInput = { token: 'refresh-token' };
      const result = await resolver.refreshToken(refreshInput);
      expect(result).toBeDefined();
      expect(authService.refresh).toHaveBeenCalledWith('refresh-token');
    });
  });

  describe('forgotPassword mutation', () => {
    it('should return true (placeholder)', async () => {
      const input = { email: 'test@example.com' };
      const result = await resolver.forgotPassword(input);
      expect(result).toBe(true);
    });
  });

  describe('logout mutation', () => {
    it('should return true (placeholder)', async () => {
      const input = { allDevices: false };
      const context = { req: { user: { sub: 1 } } };
      const result = await resolver.logout(input, context);
      expect(result).toBe(true);
    });
  });
});