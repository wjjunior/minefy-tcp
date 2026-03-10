import {
  Injectable,
  Logger,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { User, UserRole, UserStatus } from '../entities/user.entity';
import { PasswordResetToken } from '../entities/password-reset-token.entity';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { JwtPayload } from './jwt.strategy';

const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';
const ACCESS_TOKEN_SECONDS = 15 * 60;

const OBVIOUS_SECRETS = new Set([
  'secret',
  'mysecret',
  'changeme',
  'jwt-secret',
  'your-secret-key',
  'supersecret',
  'password',
]);

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
    @InjectRepository(PasswordResetToken) private tokenRepo: Repository<PasswordResetToken>,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {
    this.validateSecrets();
  }

  private validateSecrets(): void {
    const jwtSecret = this.config.getOrThrow<string>('JWT_SECRET');
    const refreshSecret = this.config.getOrThrow<string>('JWT_REFRESH_SECRET');

    if (jwtSecret.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters');
    }
    if (OBVIOUS_SECRETS.has(jwtSecret.toLowerCase())) {
      throw new Error('JWT_SECRET is using an obvious insecure default');
    }

    if (refreshSecret.length < 32) {
      throw new Error('JWT_REFRESH_SECRET must be at least 32 characters');
    }
    if (OBVIOUS_SECRETS.has(refreshSecret.toLowerCase())) {
      throw new Error('JWT_REFRESH_SECRET is using an obvious insecure default');
    }
  }

  async login(dto: LoginDto): Promise<AuthResponseDto> {
    const user = await this.userRepo.findOne({ where: { email: dto.email } });
    if (!user) {
      this.logger.warn(`Login failed: user not found [email=${dto.email}]`);
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      this.logger.warn(`Login failed: invalid password [userId=${user.id}]`);
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status !== UserStatus.ACTIVE) {
      this.logger.warn(
        `Login failed: account not active [userId=${user.id}, status=${user.status}]`,
      );
      throw new UnauthorizedException('Invalid credentials');
    }

    user.lastLogin = new Date();
    await this.userRepo.save(user);

    return this.issueTokens(user);
  }

  async refresh(refreshToken: string): Promise<AuthResponseDto> {
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify<JwtPayload>(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch (err) {
      this.logger.warn(`Token refresh failed: invalid token [error=${String(err)}]`);
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (payload.type !== 'refresh') {
      this.logger.warn(
        `Token refresh failed: wrong token type [userId=${payload.sub}, type=${payload.type}]`,
      );
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.userRepo.findOne({ where: { id: payload.sub } });
    if (!user) {
      this.logger.warn(
        `Token refresh failed: user not found [userId=${payload.sub}]`,
      );
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (user.status !== UserStatus.ACTIVE) {
      this.logger.warn(
        `Token refresh failed: account not active [userId=${user.id}, status=${user.status}]`,
      );
      throw new UnauthorizedException('Invalid refresh token');
    }

    return this.issueTokens(user);
  }

  private issueTokens(user: User): AuthResponseDto {
    const basePayload = {
      sub: user.id,
      tenantId: user.tenantId,
      role: user.role,
      email: user.email,
    };

    const accessToken = this.jwtService.sign(
      { ...basePayload, type: 'access' } satisfies JwtPayload,
      { expiresIn: ACCESS_TOKEN_EXPIRY },
    );

    const refreshToken = this.jwtService.sign(
      { ...basePayload, type: 'refresh' } satisfies JwtPayload,
      {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: REFRESH_TOKEN_EXPIRY,
      },
    );

    return { accessToken, refreshToken, expiresIn: ACCESS_TOKEN_SECONDS };
  }

  async impersonate(targetUserId: number): Promise<AuthResponseDto> {
    const user = await this.userRepo.findOne({ where: { id: targetUserId } });
    if (!user) {
      throw new BadRequestException('User not found');
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new BadRequestException('Cannot impersonate inactive user');
    }

    if (user.role === UserRole.SUPER_ADMIN) {
      throw new BadRequestException('Cannot impersonate another super admin');
    }

    return this.issueTokens(user);
  }

  /**
   * Request password reset token
   * Always returns true to prevent email enumeration
   */
  async forgotPassword(email: string): Promise<boolean> {
    const user = await this.userRepo.findOne({ where: { email } });

    // Don't reveal if user exists (security by obscurity)
    if (!user) {
      this.logger.log(`Password reset requested for non-existent email: ${email}`);
      return true;
    }

    // Delete any existing unused tokens for this user
    await this.tokenRepo.delete({ userId: user.id, usedAt: null as any });

    // Generate secure token (UUID v4)
    const token = randomUUID();

    // Token expires in 1 hour
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    // Save token to database
    const resetToken = this.tokenRepo.create({
      userId: user.id,
      token,
      expiresAt,
    });
    await this.tokenRepo.save(resetToken);

    this.logger.log(`Password reset token generated for user: ${user.id}`);

    // In production, here you would send an email with the token
    // For now, we return true (token can be retrieved from DB for testing)
    return true;
  }

  /**
   * Reset password using valid token
   */
  async resetPassword(token: string, newPassword: string): Promise<boolean> {
    // Find valid token
    const resetToken = await this.tokenRepo.findOne({
      where: { token },
      relations: ['user'],
    });

    if (!resetToken) {
      this.logger.warn(`Password reset failed: token not found`);
      throw new BadRequestException('Invalid or expired token');
    }

    // Check if token is expired
    if (resetToken.expiresAt < new Date()) {
      this.logger.warn(`Password reset failed: token expired [userId=${resetToken.userId}]`);
      throw new BadRequestException('Invalid or expired token');
    }

    // Check if token was already used
    if (resetToken.usedAt) {
      this.logger.warn(`Password reset failed: token already used [userId=${resetToken.userId}]`);
      throw new BadRequestException('Invalid or expired token');
    }

    // Validate password strength
    if (newPassword.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 12);

    // Update user password
    await this.userRepo.update(
      { id: resetToken.userId },
      { passwordHash }
    );

    // Mark token as used
    resetToken.usedAt = new Date();
    await this.tokenRepo.save(resetToken);

    // Delete all other unused tokens for this user (cleanup)
    await this.tokenRepo.delete({
      userId: resetToken.userId,
      usedAt: null as any,
      id: resetToken.id, // Exclude current token (already marked as used)
    });

    this.logger.log(`Password reset successful for user: ${resetToken.userId}`);
    return true;
  }
}
