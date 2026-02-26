import {
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User, UserStatus } from '@minefy/types/user.entity';
import { LoginDto } from '@minefy/types/login.dto';
import { AuthResponseDto } from '@minefy/types/auth-response.dto';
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
}
