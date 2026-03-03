import { Injectable, Logger } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validateSync, ValidationError } from 'class-validator';
import { EnvironmentVariables, Environment, LogLevel } from './env.validation';

/**
 * Custom Config Service with validation
 * Validates all environment variables on startup
 * Fails fast if any required config is invalid
 */
@Injectable()
export class MinefyConfigService {
  private readonly logger = new Logger(MinefyConfigService.name);
  private readonly validatedConfig: EnvironmentVariables;

  constructor(private nestConfigService: NestConfigService) {
    this.validatedConfig = this.validateConfig();
    this.validateSecuritySettings();
    this.logConfigSummary();
  }

  /**
   * Validate and transform environment variables
   * Throws error on validation failure (fail fast)
   */
  private validateConfig(): EnvironmentVariables {
    const rawConfig = this.getRawConfig();
    
    const validatedConfig = plainToInstance(EnvironmentVariables, rawConfig, {
      enableImplicitConversion: true,
      excludeExtraneousValues: false,
    });

    const errors = validateSync(validatedConfig, {
      skipMissingProperties: false,
      whitelist: true,
      forbidNonWhitelisted: false,
    });

    if (errors.length > 0) {
      const errorMessages = this.formatValidationErrors(errors);
      this.logger.error('❌ Configuration validation failed:');
      errorMessages.forEach(msg => this.logger.error(`  - ${msg}`));
      throw new Error(`Configuration validation failed:\n${errorMessages.join('\n')}`);
    }

    this.logger.log('✅ Configuration validated successfully');
    return validatedConfig;
  }

  /**
   * Get raw config from environment variables via Nest ConfigService
   */
  private getRawConfig(): Record<string, unknown> {
    return {
      NODE_ENV: this.nestConfigService.get<string>('NODE_ENV'),
      DB_NAME: this.nestConfigService.get<string>('DB_NAME'),
      DB_USER: this.nestConfigService.get<string>('DB_USER'),
      DB_PASSWORD: this.nestConfigService.get<string>('DB_PASSWORD'),
      DB_HOST: this.nestConfigService.get<string>('DB_HOST'),
      DB_PORT: this.nestConfigService.get<string>('DB_PORT'),
      DB_EXTERNAL_PORT: this.nestConfigService.get<string>('DB_EXTERNAL_PORT'),
      TCP_PORT: this.nestConfigService.get<string>('TCP_PORT'),
      LOG_LEVEL: this.nestConfigService.get<string>('LOG_LEVEL'),
      REDIS_URL: this.nestConfigService.get<string>('REDIS_URL'),
      REDIS_HOST: this.nestConfigService.get<string>('REDIS_HOST'),
      REDIS_PORT: this.nestConfigService.get<string>('REDIS_PORT'),
      REDIS_PASSWORD: this.nestConfigService.get<string>('REDIS_PASSWORD'),
      PLATFORM_PORT: this.nestConfigService.get<string>('PLATFORM_PORT'),
      JWT_SECRET: this.nestConfigService.get<string>('JWT_SECRET'),
      JWT_REFRESH_SECRET: this.nestConfigService.get<string>('JWT_REFRESH_SECRET'),
      JWT_EXPIRATION: this.nestConfigService.get<string>('JWT_EXPIRATION'),
      JWT_REFRESH_EXPIRATION: this.nestConfigService.get<string>('JWT_REFRESH_EXPIRATION'),
      CORS_ORIGINS: this.nestConfigService.get<string>('CORS_ORIGINS'),
      THROTTLE_TTL: this.nestConfigService.get<string>('THROTTLE_TTL'),
      THROTTLE_LIMIT: this.nestConfigService.get<string>('THROTTLE_LIMIT'),
      TYPEORM_SYNCHRONIZE: this.nestConfigService.get<string>('TYPEORM_SYNCHRONIZE'),
      WEB_PORT: this.nestConfigService.get<string>('WEB_PORT'),
      NEXT_PUBLIC_API_URL: this.nestConfigService.get<string>('NEXT_PUBLIC_API_URL'),
      EMAIL_PROVIDER: this.nestConfigService.get<string>('EMAIL_PROVIDER'),
      RESEND_API_KEY: this.nestConfigService.get<string>('RESEND_API_KEY'),
      SENDGRID_API_KEY: this.nestConfigService.get<string>('SENDGRID_API_KEY'),
      SMTP_HOST: this.nestConfigService.get<string>('SMTP_HOST'),
      SMTP_PORT: this.nestConfigService.get<string>('SMTP_PORT'),
      SMTP_SECURE: this.nestConfigService.get<string>('SMTP_SECURE'),
      SMTP_USER: this.nestConfigService.get<string>('SMTP_USER'),
      SMTP_PASSWORD: this.nestConfigService.get<string>('SMTP_PASSWORD'),
      EMAIL_FROM: this.nestConfigService.get<string>('EMAIL_FROM'),
      EMAIL_FROM_NAME: this.nestConfigService.get<string>('EMAIL_FROM_NAME'),
      TZ: this.nestConfigService.get<string>('TZ'),
      SENTRY_DSN: this.nestConfigService.get<string>('SENTRY_DSN'),
      NEW_RELIC_LICENSE_KEY: this.nestConfigService.get<string>('NEW_RELIC_LICENSE_KEY'),
      NEW_RELIC_APP_NAME: this.nestConfigService.get<string>('NEW_RELIC_APP_NAME'),
      DD_API_KEY: this.nestConfigService.get<string>('DD_API_KEY'),
      DD_SITE: this.nestConfigService.get<string>('DD_SITE'),
      FEATURE_WEBHOOKS: this.nestConfigService.get<string>('FEATURE_WEBHOOKS'),
      FEATURE_WHATSAPP_NOTIFICATIONS: this.nestConfigService.get<string>('FEATURE_WHATSAPP_NOTIFICATIONS'),
      FEATURE_PUSH_NOTIFICATIONS: this.nestConfigService.get<string>('FEATURE_PUSH_NOTIFICATIONS'),
      DEBUG: this.nestConfigService.get<string>('DEBUG'),
      SEED_DEMO_DATA: this.nestConfigService.get<string>('SEED_DEMO_DATA'),
    };
  }

  /**
   * Format validation errors for logging
   */
  private formatValidationErrors(errors: ValidationError[]): string[] {
    const messages: string[] = [];
    
    for (const error of errors) {
      if (error.constraints) {
        const constraints = Object.values(error.constraints);
        messages.push(`${error.property}: ${constraints.join(', ')}`);
      }
      if (error.children && error.children.length > 0) {
        messages.push(...this.formatValidationErrors(error.children));
      }
    }
    
    return messages;
  }

  /**
   * Validate security-critical settings
   */
  private validateSecuritySettings(): void {
    const jwtSecret = this.validatedConfig.JWT_SECRET;
    const refreshSecret = this.validatedConfig.JWT_REFRESH_SECRET;
    const dbPassword = this.validatedConfig.DB_PASSWORD;

    const obviousSecrets = [
      'secret',
      'mysecret',
      'changeme',
      'jwt-secret',
      'your-secret-key',
      'supersecret',
      'password',
      'CHANGE_ME_USE_A_STRONG_PASSWORD',
      'CHANGE_ME_JWT_SECRET',
      'CHANGE_ME_REFRESH_SECRET',
    ];

    // Check JWT secrets
    if (jwtSecret.length < 32) {
      throw new Error('JWT_SECRET must be at least 32 characters long');
    }
    if (obviousSecrets.some(s => jwtSecret.toLowerCase().includes(s.toLowerCase()))) {
      throw new Error('JWT_SECRET is using an obvious insecure default value');
    }

    // Check refresh secret
    if (refreshSecret.length < 32) {
      throw new Error('JWT_REFRESH_SECRET must be at least 32 characters long');
    }
    if (obviousSecrets.some(s => refreshSecret.toLowerCase().includes(s.toLowerCase()))) {
      throw new Error('JWT_REFRESH_SECRET is using an obvious insecure default value');
    }

    // Check DB password in production
    if (this.isProduction) {
      if (obviousSecrets.some(s => dbPassword.toLowerCase().includes(s.toLowerCase()))) {
        throw new Error('DB_PASSWORD is using an obvious insecure default value in production');
      }
    }

    this.logger.log('✅ Security settings validated');
  }

  /**
   * Log configuration summary (without sensitive values)
   */
  private logConfigSummary(): void {
    const config = this.validatedConfig;
    
    this.logger.log('📋 Configuration Summary:');
    this.logger.log(`  Environment: ${config.NODE_ENV}`);
    this.logger.log(`  Database: ${config.DB_HOST}:${config.DB_PORT}/${config.DB_NAME}`);
    this.logger.log(`  Platform Port: ${config.PLATFORM_PORT}`);
    this.logger.log(`  Redis: ${config.REDIS_HOST}:${config.REDIS_PORT}`);
    this.logger.log(`  Log Level: ${config.LOG_LEVEL}`);
    this.logger.log(`  JWT Expiration: ${config.JWT_EXPIRATION}`);
    this.logger.log(`  Rate Limit: ${config.THROTTLE_LIMIT} requests per ${config.THROTTLE_TTL}s`);
    this.logger.log(`  CORS Origins: ${config.CORS_ORIGINS}`);
    
    if (config.SENTRY_DSN) {
      this.logger.log('  Sentry: Enabled');
    }
    if (config.NEW_RELIC_LICENSE_KEY) {
      this.logger.log('  New Relic: Enabled');
    }
    if (config.DD_API_KEY) {
      this.logger.log('  Datadog: Enabled');
    }
  }

  // ─── Getters for common config values ─────────────────────────────────────────

  get isDevelopment(): boolean {
    return this.validatedConfig.NODE_ENV === Environment.DEVELOPMENT;
  }

  get isProduction(): boolean {
    return this.validatedConfig.NODE_ENV === Environment.PRODUCTION;
  }

  get isTest(): boolean {
    return this.validatedConfig.NODE_ENV === Environment.TEST;
  }

  get port(): number {
    return this.validatedConfig.PLATFORM_PORT;
  }

  get databaseUrl(): string {
    const { DB_USER, DB_PASSWORD, DB_HOST, DB_PORT, DB_NAME } = this.validatedConfig;
    return `postgresql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${DB_NAME}`;
  }

  get redisUrl(): string {
    if (this.validatedConfig.REDIS_URL) {
      return this.validatedConfig.REDIS_URL;
    }
    const { REDIS_HOST, REDIS_PORT, REDIS_PASSWORD } = this.validatedConfig;
    const auth = REDIS_PASSWORD ? `:${REDIS_PASSWORD}@` : '';
    return `redis://${auth}${REDIS_HOST}:${REDIS_PORT}/0`;
  }

  get jwtSecret(): string {
    return this.validatedConfig.JWT_SECRET;
  }

  get jwtRefreshSecret(): string {
    return this.validatedConfig.JWT_REFRESH_SECRET;
  }

  get jwtExpiration(): string {
    return this.validatedConfig.JWT_EXPIRATION;
  }

  get jwtRefreshExpiration(): string {
    return this.validatedConfig.JWT_REFRESH_EXPIRATION;
  }

  get corsOrigins(): string[] {
    return this.validatedConfig.CORS_ORIGINS.split(',').map(o => o.trim());
  }

  get throttleTtl(): number {
    return this.validatedConfig.THROTTLE_TTL;
  }

  get throttleLimit(): number {
    return this.validatedConfig.THROTTLE_LIMIT;
  }

  get typeormSynchronize(): boolean {
    return this.validatedConfig.TYPEORM_SYNCHRONIZE;
  }

  get logLevel(): LogLevel {
    return this.validatedConfig.LOG_LEVEL;
  }

  get timezone(): string {
    return this.validatedConfig.TZ;
  }

  get featureWebhooks(): boolean {
    return this.validatedConfig.FEATURE_WEBHOOKS;
  }

  get featureWhatsAppNotifications(): boolean {
    return this.validatedConfig.FEATURE_WHATSAPP_NOTIFICATIONS;
  }

  get featurePushNotifications(): boolean {
    return this.validatedConfig.FEATURE_PUSH_NOTIFICATIONS;
  }

  get debug(): boolean {
    return this.validatedConfig.DEBUG;
  }

  get seedDemoData(): boolean {
    return this.validatedConfig.SEED_DEMO_DATA;
  }

  /**
   * Get any config value by key
   */
  get<T>(key: keyof EnvironmentVariables): T {
    return this.validatedConfig[key] as T;
  }
}
