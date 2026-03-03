import { IsString, IsNumber, IsOptional, IsEnum, Min, Max, IsBoolean, ValidateIf, IsNotEmpty } from 'class-validator';
import { Expose, Transform, Type } from 'class-transformer';

export enum Environment {
  DEVELOPMENT = 'development',
  STAGING = 'staging',
  PRODUCTION = 'production',
  TEST = 'test',
}

export enum LogLevel {
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARNING = 'WARNING',
  ERROR = 'ERROR',
  CRITICAL = 'CRITICAL',
}

/**
 * Environment variables validation schema
 * Uses class-validator decorators to validate all env vars
 * Fail fast if any required config is invalid
 */
export class EnvironmentVariables {
  // ─── Environment ─────────────────────────────────────────────────────────────
  @IsEnum(Environment)
  @IsOptional()
  @Expose()
  NODE_ENV: Environment = Environment.DEVELOPMENT;

  // ─── Database (PostgreSQL) ───────────────────────────────────────────────────
  @IsString()
  @IsNotEmpty()
  @Expose()
  DB_NAME!: string;

  @IsString()
  @IsNotEmpty()
  @Expose()
  DB_USER!: string;

  @IsString()
  @IsNotEmpty()
  @Expose()
  DB_PASSWORD!: string;

  @IsString()
  @IsNotEmpty()
  @Expose()
  DB_HOST!: string;

  @IsNumber()
  @Min(1)
  @Max(65535)
  @IsOptional()
  @Type(() => Number)
  @Expose()
  DB_PORT: number = 5432;

  @IsNumber()
  @Min(1)
  @Max(65535)
  @IsOptional()
  @Type(() => Number)
  @Expose()
  DB_EXTERNAL_PORT: number = 5433;

  // ─── TCP Server (Ingestor) ────────────────────────────────────────────────────
  @IsNumber()
  @Min(1)
  @Max(65535)
  @IsOptional()
  @Type(() => Number)
  @Expose()
  TCP_PORT: number = 9281;

  @IsEnum(LogLevel)
  @IsOptional()
  @Expose()
  LOG_LEVEL: LogLevel = LogLevel.INFO;

  // ─── Redis ────────────────────────────────────────────────────────────────────
  @IsString()
  @IsOptional()
  @Expose()
  REDIS_URL?: string;

  @IsString()
  @IsOptional()
  @Expose()
  REDIS_HOST: string = 'redis';

  @IsNumber()
  @Min(1)
  @Max(65535)
  @IsOptional()
  @Type(() => Number)
  @Expose()
  REDIS_PORT: number = 6379;

  @IsString()
  @IsOptional()
  @Expose()
  REDIS_PASSWORD?: string;

  // ─── Platform API (NestJS) ────────────────────────────────────────────────────
  @IsNumber()
  @Min(1)
  @Max(65535)
  @IsOptional()
  @Type(() => Number)
  @Expose()
  PLATFORM_PORT: number = 3000;

  // ─── JWT Configuration ────────────────────────────────────────────────────────
  @IsString()
  @IsNotEmpty()
  @Expose()
  JWT_SECRET!: string;

  @IsString()
  @IsNotEmpty()
  @Expose()
  JWT_REFRESH_SECRET!: string;

  @IsString()
  @IsOptional()
  @Expose()
  JWT_EXPIRATION: string = '15m';

  @IsString()
  @IsOptional()
  @Expose()
  JWT_REFRESH_EXPIRATION: string = '7d';

  // ─── CORS Configuration ───────────────────────────────────────────────────────
  @IsString()
  @IsOptional()
  @Expose()
  CORS_ORIGINS: string = 'http://localhost:3001';

  // ─── Rate Limiting ────────────────────────────────────────────────────────────
  @IsNumber()
  @Min(1)
  @IsOptional()
  @Type(() => Number)
  @Expose()
  THROTTLE_TTL: number = 60;

  @IsNumber()
  @Min(1)
  @IsOptional()
  @Type(() => Number)
  @Expose()
  THROTTLE_LIMIT: number = 100;

  // ─── TypeORM Configuration ────────────────────────────────────────────────────
  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @Expose()
  TYPEORM_SYNCHRONIZE: boolean = false;

  // ─── Web Dashboard ────────────────────────────────────────────────────────────
  @IsNumber()
  @Min(1)
  @Max(65535)
  @IsOptional()
  @Type(() => Number)
  @Expose()
  WEB_PORT: number = 3001;

  @IsString()
  @IsOptional()
  @Expose()
  NEXT_PUBLIC_API_URL: string = 'http://localhost:3000';

  // ─── Email (Optional) ─────────────────────────────────────────────────────────
  @IsString()
  @IsOptional()
  @Expose()
  EMAIL_PROVIDER?: string;

  @IsString()
  @IsOptional()
  @Expose()
  RESEND_API_KEY?: string;

  @IsString()
  @IsOptional()
  @Expose()
  SENDGRID_API_KEY?: string;

  @IsString()
  @IsOptional()
  @Expose()
  SMTP_HOST?: string;

  @IsNumber()
  @Min(1)
  @Max(65535)
  @IsOptional()
  @Type(() => Number)
  @Expose()
  SMTP_PORT?: number;

  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @Expose()
  SMTP_SECURE: boolean = false;

  @IsString()
  @IsOptional()
  @Expose()
  SMTP_USER?: string;

  @IsString()
  @IsOptional()
  @Expose()
  SMTP_PASSWORD?: string;

  @IsString()
  @IsOptional()
  @Expose()
  EMAIL_FROM?: string;

  @IsString()
  @IsOptional()
  @Expose()
  EMAIL_FROM_NAME?: string;

  // ─── Timezone ─────────────────────────────────────────────────────────────────
  @IsString()
  @IsOptional()
  @Expose()
  TZ: string = 'America/Sao_Paulo';

  // ─── External Services (Optional) ─────────────────────────────────────────────
  @IsString()
  @IsOptional()
  @Expose()
  SENTRY_DSN?: string;

  @IsString()
  @IsOptional()
  @Expose()
  NEW_RELIC_LICENSE_KEY?: string;

  @IsString()
  @IsOptional()
  @Expose()
  NEW_RELIC_APP_NAME?: string;

  @IsString()
  @IsOptional()
  @Expose()
  DD_API_KEY?: string;

  @IsString()
  @IsOptional()
  @Expose()
  DD_SITE?: string;

  // ─── Feature Flags (Optional) ─────────────────────────────────────────────────
  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @Expose()
  FEATURE_WEBHOOKS: boolean = false;

  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @Expose()
  FEATURE_WHATSAPP_NOTIFICATIONS: boolean = false;

  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @Expose()
  FEATURE_PUSH_NOTIFICATIONS: boolean = false;

  // ─── Development Only ─────────────────────────────────────────────────────────
  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @Expose()
  DEBUG: boolean = false;

  @IsBoolean()
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true') return true;
    if (value === 'false') return false;
    return value;
  })
  @Expose()
  SEED_DEMO_DATA: boolean = false;
}
