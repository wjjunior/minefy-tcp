import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from '../auth.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { UnauthorizedException, BadRequestException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { User, UserRole, UserStatus } from '../../entities/user.entity';
import { PasswordResetToken } from '../../entities/password-reset-token.entity';

// Mock bcrypt
jest.mock('bcrypt', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  let userRepo: Repository<User>;
  let tokenRepo: Repository<PasswordResetToken>;
  let jwtService: JwtService;

  const mockUser: User = {
    id: 1,
    tenantId: 1,
    name: 'Test User',
    email: 'test@example.com',
    passwordHash: 'hashedPassword',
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

  const mockConfigService = {
    getOrThrow: jest.fn((key: string) => {
      if (key === 'JWT_SECRET') return 'a-very-long-and-secure-secret-key-32chars!';
      if (key === 'JWT_REFRESH_SECRET') return 'another-very-long-secure-refresh-secret!';
      throw new Error(`Unknown config key: ${key}`);
    }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: jest.fn(),
            save: jest.fn().mockImplementation((user) => Promise.resolve(user)),
            update: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(PasswordResetToken),
          useValue: {
            findOne: jest.fn(),
            create: jest.fn(),
            save: jest.fn(),
            delete: jest.fn(),
          },
        },
        {
          provide: JwtService,
          useValue: {
            sign: jest.fn().mockReturnValue('mock-token'),
            verify: jest.fn(),
          },
        },
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    userRepo = module.get<Repository<User>>(getRepositoryToken(User));
    tokenRepo = module.get<Repository<PasswordResetToken>>(getRepositoryToken(PasswordResetToken));
    jwtService = module.get<JwtService>(JwtService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('login', () => {
    it('should return tokens on successful login', async () => {
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const result = await service.login({ email: 'test@example.com', password: 'password' });

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('expiresIn');
    });

    it('should throw UnauthorizedException if user not found', async () => {
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(null);

      await expect(
        service.login({ email: 'nonexistent@example.com', password: 'password' })
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if password is invalid', async () => {
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        service.login({ email: 'test@example.com', password: 'wrongpassword' })
      ).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException if user is not active', async () => {
      jest.spyOn(userRepo, 'findOne').mockResolvedValue({
        ...mockUser,
        status: UserStatus.INACTIVE,
      });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      await expect(
        service.login({ email: 'test@example.com', password: 'password' })
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('refresh', () => {
    it('should return new tokens on valid refresh', async () => {
      jest.spyOn(jwtService, 'verify').mockReturnValue({
        sub: 1,
        type: 'refresh',
      });
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(mockUser);

      const result = await service.refresh('valid-refresh-token');

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
    });

    it('should throw UnauthorizedException for invalid token', async () => {
      jest.spyOn(jwtService, 'verify').mockImplementation(() => {
        throw new Error('Invalid token');
      });

      await expect(service.refresh('invalid-token')).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException for wrong token type', async () => {
      jest.spyOn(jwtService, 'verify').mockReturnValue({
        sub: 1,
        type: 'access',
      });

      await expect(service.refresh('access-token')).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('forgotPassword', () => {
    it('should return true and create token for existing user', async () => {
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(mockUser);
      jest.spyOn(tokenRepo, 'delete').mockResolvedValue({ affected: 1, raw: {} });
      jest.spyOn(tokenRepo, 'create').mockReturnValue({} as PasswordResetToken);
      jest.spyOn(tokenRepo, 'save').mockResolvedValue({} as PasswordResetToken);

      const result = await service.forgotPassword('test@example.com');

      expect(result).toBe(true);
      expect(tokenRepo.delete).toHaveBeenCalledWith({ userId: 1, usedAt: null });
      expect(tokenRepo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 1,
          token: expect.any(String),
          expiresAt: expect.any(Date),
        })
      );
      expect(tokenRepo.save).toHaveBeenCalled();
    });

    it('should return true even for non-existent user (security by obscurity)', async () => {
      jest.spyOn(userRepo, 'findOne').mockResolvedValue(null);

      const result = await service.forgotPassword('nonexistent@example.com');

      expect(result).toBe(true);
      expect(tokenRepo.create).not.toHaveBeenCalled();
    });
  });

  describe('resetPassword', () => {
    const mockToken: PasswordResetToken = {
      id: 1,
      userId: 1,
      token: 'valid-token',
      expiresAt: new Date(Date.now() + 3600000), // 1 hour from now
      usedAt: null,
      createdAt: new Date(),
      user: mockUser,
    };

    it('should reset password with valid token', async () => {
      jest.spyOn(tokenRepo, 'findOne').mockResolvedValue(mockToken);
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHashedPassword');
      jest.spyOn(userRepo, 'update').mockResolvedValue({ affected: 1, raw: {}, generatedMaps: [] });
      jest.spyOn(tokenRepo, 'save').mockResolvedValue({ ...mockToken, usedAt: new Date() });
      jest.spyOn(tokenRepo, 'delete').mockResolvedValue({ affected: 0, raw: {} });

      const result = await service.resetPassword('valid-token', 'newPassword123');

      expect(result).toBe(true);
      expect(bcrypt.hash).toHaveBeenCalledWith('newPassword123', 12);
      expect(userRepo.update).toHaveBeenCalledWith(
        { id: 1 },
        { passwordHash: 'newHashedPassword' }
      );
      expect(tokenRepo.save).toHaveBeenCalledWith(
        expect.objectContaining({ usedAt: expect.any(Date) })
      );
    });

    it('should throw BadRequestException for non-existent token', async () => {
      jest.spyOn(tokenRepo, 'findOne').mockResolvedValue(null);

      await expect(
        service.resetPassword('invalid-token', 'newPassword123')
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for expired token', async () => {
      jest.spyOn(tokenRepo, 'findOne').mockResolvedValue({
        ...mockToken,
        expiresAt: new Date(Date.now() - 3600000), // 1 hour ago
      });

      await expect(
        service.resetPassword('expired-token', 'newPassword123')
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for already used token', async () => {
      jest.spyOn(tokenRepo, 'findOne').mockResolvedValue({
        ...mockToken,
        usedAt: new Date(),
      });

      await expect(
        service.resetPassword('used-token', 'newPassword123')
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for short password', async () => {
      jest.spyOn(tokenRepo, 'findOne').mockResolvedValue(mockToken);

      await expect(
        service.resetPassword('valid-token', 'short')
      ).rejects.toThrow(BadRequestException);
    });
  });
});
