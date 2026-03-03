import { Test, TestingModule } from '@nestjs/testing';
import { MinefyConfigService } from '../config.service';
import { ConfigService as NestConfigService } from '@nestjs/config';
import { Environment, LogLevel } from '../env.validation';

// Mock Nest ConfigService
const createMockConfigService = (overrides: Record<string, string | undefined> = {}) => {
  const defaults: Record<string, string | undefined> = {
    NODE_ENV: 'development',
    DB_NAME: 'minefy_tcp',
    DB_USER: 'minefy',
    DB_PASSWORD: 'SecurePassword123!',
    DB_HOST: 'localhost',
    DB_PORT: '5432',
    DB_EXTERNAL_PORT: '5433',
    PLATFORM_PORT: '3000',
    JWT_SECRET: 'a'.repeat(32), // 32 chars minimum
    JWT_REFRESH_SECRET: 'b'.repeat(32),
    JWT_EXPIRATION: '15m',
    JWT_REFRESH_EXPIRATION: '7d',
    REDIS_HOST: 'redis',
    REDIS_PORT: '6379',
    CORS_ORIGINS: 'http://localhost:3001',
    THROTTLE_TTL: '60',
    THROTTLE_LIMIT: '100',
    TYPEORM_SYNCHRONIZE: 'false',
    WEB_PORT: '3001',
    NEXT_PUBLIC_API_URL: 'http://localhost:3000',
    TZ: 'America/Sao_Paulo',
    LOG_LEVEL: 'INFO',
    FEATURE_WEBHOOKS: 'false',
    FEATURE_WHATSAPP_NOTIFICATIONS: 'false',
    FEATURE_PUSH_NOTIFICATIONS: 'false',
    DEBUG: 'false',
    SEED_DEMO_DATA: 'false',
  };

  const env = { ...defaults, ...overrides };
  
  return {
    get: jest.fn((key: string) => env[key]),
    getOrThrow: jest.fn((key: string) => {
      const value = env[key];
      if (value === undefined) {
        throw new Error(`Configuration key "${key}" does not exist`);
      }
      return value;
    }),
  };
};

describe('MinefyConfigService', () => {
  let service: MinefyConfigService;

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined with valid configuration', async () => {
    const mockNestConfigService = createMockConfigService();
    
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MinefyConfigService,
        { provide: NestConfigService, useValue: mockNestConfigService },
      ],
    }).compile();

    service = module.get<MinefyConfigService>(MinefyConfigService);
    expect(service).toBeDefined();
  });

  describe('environment detection', () => {
    it('should detect development environment', async () => {
      const mockNestConfigService = createMockConfigService();
      
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MinefyConfigService,
          { provide: NestConfigService, useValue: mockNestConfigService },
        ],
      }).compile();

      service = module.get<MinefyConfigService>(MinefyConfigService);
      expect(service.isDevelopment).toBe(true);
      expect(service.isProduction).toBe(false);
      expect(service.isTest).toBe(false);
    });

    it('should detect production environment', async () => {
      const mockNestConfigService = createMockConfigService({ 
        NODE_ENV: 'production',
        DB_PASSWORD: 'Xk9#mP2$vL7@nQ4',
      });
      
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MinefyConfigService,
          { provide: NestConfigService, useValue: mockNestConfigService },
        ],
      }).compile();

      service = module.get<MinefyConfigService>(MinefyConfigService);
      expect(service.isProduction).toBe(true);
      expect(service.isDevelopment).toBe(false);
    });
  });

  describe('database configuration', () => {
    it('should return database URL', async () => {
      const mockNestConfigService = createMockConfigService();
      
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MinefyConfigService,
          { provide: NestConfigService, useValue: mockNestConfigService },
        ],
      }).compile();

      service = module.get<MinefyConfigService>(MinefyConfigService);
      expect(service.databaseUrl).toBe('postgresql://minefy:SecurePassword123!@localhost:5432/minefy_tcp');
    });
  });

  describe('JWT configuration', () => {
    it('should return JWT secrets', async () => {
      const mockNestConfigService = createMockConfigService();
      
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MinefyConfigService,
          { provide: NestConfigService, useValue: mockNestConfigService },
        ],
      }).compile();

      service = module.get<MinefyConfigService>(MinefyConfigService);
      expect(service.jwtSecret).toBe('a'.repeat(32));
      expect(service.jwtRefreshSecret).toBe('b'.repeat(32));
      expect(service.jwtExpiration).toBe('15m');
      expect(service.jwtRefreshExpiration).toBe('7d');
    });
  });

  describe('CORS configuration', () => {
    it('should parse CORS origins', async () => {
      const mockNestConfigService = createMockConfigService({ 
        CORS_ORIGINS: 'http://localhost:3001,https://app.minefy.com' 
      });
      
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MinefyConfigService,
          { provide: NestConfigService, useValue: mockNestConfigService },
        ],
      }).compile();

      service = module.get<MinefyConfigService>(MinefyConfigService);
      expect(service.corsOrigins).toEqual(['http://localhost:3001', 'https://app.minefy.com']);
    });
  });

  describe('rate limiting', () => {
    it('should return throttle settings with defaults', async () => {
      const mockNestConfigService = createMockConfigService();
      
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MinefyConfigService,
          { provide: NestConfigService, useValue: mockNestConfigService },
        ],
      }).compile();

      service = module.get<MinefyConfigService>(MinefyConfigService);
      expect(service.throttleTtl).toBe(60);
      expect(service.throttleLimit).toBe(100);
    });

    it('should return custom throttle settings', async () => {
      const mockNestConfigService = createMockConfigService({ 
        THROTTLE_TTL: '120',
        THROTTLE_LIMIT: '200',
      });
      
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MinefyConfigService,
          { provide: NestConfigService, useValue: mockNestConfigService },
        ],
      }).compile();

      service = module.get<MinefyConfigService>(MinefyConfigService);
      expect(service.throttleTtl).toBe(120);
      expect(service.throttleLimit).toBe(200);
    });
  });

  describe('security validation', () => {
    it('should throw error for short JWT_SECRET', async () => {
      const mockNestConfigService = createMockConfigService({ JWT_SECRET: 'short' });

      await expect(
        Test.createTestingModule({
          providers: [
            MinefyConfigService,
            { provide: NestConfigService, useValue: mockNestConfigService },
          ],
        }).compile(),
      ).rejects.toThrow('JWT_SECRET must be at least 32 characters long');
    });

    it('should throw error for obvious JWT_SECRET', async () => {
      const mockNestConfigService = createMockConfigService({ 
        JWT_SECRET: 'my-secret-key-32-characters-long-xxxxx',
        JWT_REFRESH_SECRET: 'my-refresh-secret-key-32-chars-long-xxx',
      });

      await expect(
        Test.createTestingModule({
          providers: [
            MinefyConfigService,
            { provide: NestConfigService, useValue: mockNestConfigService },
          ],
        }).compile(),
      ).rejects.toThrow('JWT_SECRET is using an obvious insecure default value');
    });

    it('should throw error for short JWT_REFRESH_SECRET', async () => {
      const mockNestConfigService = createMockConfigService({ 
        JWT_SECRET: 'a'.repeat(32),
        JWT_REFRESH_SECRET: 'short' 
      });

      await expect(
        Test.createTestingModule({
          providers: [
            MinefyConfigService,
            { provide: NestConfigService, useValue: mockNestConfigService },
          ],
        }).compile(),
      ).rejects.toThrow('JWT_REFRESH_SECRET must be at least 32 characters long');
    });
  });

  describe('feature flags', () => {
    it('should enable features when set to true', async () => {
      const mockNestConfigService = createMockConfigService({ 
        FEATURE_WEBHOOKS: 'true',
        FEATURE_WHATSAPP_NOTIFICATIONS: 'true',
        FEATURE_PUSH_NOTIFICATIONS: 'true',
      });
      
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MinefyConfigService,
          { provide: NestConfigService, useValue: mockNestConfigService },
        ],
      }).compile();

      service = module.get<MinefyConfigService>(MinefyConfigService);
      expect(service.featureWebhooks).toBe(true);
      expect(service.featureWhatsAppNotifications).toBe(true);
      expect(service.featurePushNotifications).toBe(true);
    });
  });

  describe('generic getter', () => {
    it('should get any config value', async () => {
      const mockNestConfigService = createMockConfigService();
      
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          MinefyConfigService,
          { provide: NestConfigService, useValue: mockNestConfigService },
        ],
      }).compile();

      service = module.get<MinefyConfigService>(MinefyConfigService);
      expect(service.get('DB_NAME')).toBe('minefy_tcp');
      expect(service.get('LOG_LEVEL')).toBe(LogLevel.INFO);
    });
  });
});
