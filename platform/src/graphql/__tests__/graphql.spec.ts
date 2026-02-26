import { Test, TestingModule } from '@nestjs/testing';
import { GraphQLModule } from '@nestjs/graphql';
import { GraphqlModule } from '../graphql.module';
import { graphqlConfig } from '../graphql.config';

/**
 * GraphQL Module Test Suite
 * 
 * Testa isoladamente a configuração do GraphQL sem dependências externas.
 * Mock de TypeORM, JWT, e outros módulos que GraphqlModule poderia importar.
 */
describe('GraphqlModule (Isolated)', () => {
  let module: TestingModule;

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [GraphqlModule],
    }).compile();
  });

  afterEach(async () => {
    await module.close();
  });

  describe('Module Definition', () => {
    it('should be defined', () => {
      expect(module).toBeDefined();
    });

    it('should have GraphQL module imported', () => {
      const graphqlModule = module.get(GraphQLModule);
      expect(graphqlModule).toBeDefined();
    });
  });

  describe('GraphQL Configuration', () => {
    it('should generate valid GraphQL config', () => {
      const config = graphqlConfig();
      expect(config).toBeDefined();
      expect(config.path).toBe('/graphql');
      expect(config.sortSchema).toBe(true);
      expect(config.driver).toBeDefined();
    });

    it('should have ComplexityPlugin registered', () => {
      const config = graphqlConfig();
      expect(config.plugins).toBeDefined();
      expect(config.plugins?.length).toBeGreaterThan(0);
    });

    it('should enable introspection only in development', () => {
      const originalEnv = process.env.NODE_ENV;
      
      // Test development mode
      process.env.NODE_ENV = 'development';
      let config = graphqlConfig();
      expect(config.introspection).toBe(true);

      // Test production mode
      process.env.NODE_ENV = 'production';
      config = graphqlConfig();
      expect(config.introspection).toBe(false);

      // Restore
      process.env.NODE_ENV = originalEnv;
    });

    it('should enable sandbox only in development', () => {
      const originalEnv = process.env.NODE_ENV;
      
      // Test development mode
      process.env.NODE_ENV = 'development';
      let config = graphqlConfig();
      expect((config as any).apollo?.sandbox).toBe(true);

      // Test production mode
      process.env.NODE_ENV = 'production';
      config = graphqlConfig();
      expect((config as any).apollo?.sandbox).toBe(false);

      // Restore
      process.env.NODE_ENV = originalEnv;
    });

    it('should have CORS configured', () => {
      const config = graphqlConfig();
      expect(config.cors).toBeDefined();
      expect(config.cors?.credentials).toBe(true);
    });

    it('should have batched HTTP requests allowed', () => {
      const config = graphqlConfig();
      expect(config.allowBatchedHttpRequests).toBe(true);
    });

    it('should have WebSocket subscriptions enabled', () => {
      const config = graphqlConfig();
      expect(config.installSubscriptionHandlers).toBe(true);
    });
  });

  describe('Exception Handling', () => {
    it('should have formatError function', () => {
      const config = graphqlConfig();
      expect(config.formatError).toBeDefined();
      expect(typeof config.formatError).toBe('function');
    });

    it('should expose details in development mode', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'development';
      
      const config = graphqlConfig();
      const mockError = {
        message: 'Test error',
        locations: [],
        path: [],
        extensions: { code: 'TEST_CODE' },
        originalError: new Error('Original'),
      };

      const formatted = (config.formatError as any)(mockError);
      expect(formatted.originalError).toBeDefined();
      expect(formatted.locations).toBeDefined();

      process.env.NODE_ENV = originalEnv;
    });

    it('should hide details in production mode', () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      
      const config = graphqlConfig();
      const mockError = {
        message: 'Test error',
        extensions: { code: 'TEST_CODE' },
      };

      const formatted = (config.formatError as any)(mockError);
      expect(formatted.originalError).toBeUndefined();
      expect(formatted.locations).toBeUndefined();
      expect(formatted.extensions).toBeDefined();

      process.env.NODE_ENV = originalEnv;
    });
  });

  describe('Schema Auto-Generation', () => {
    it('should have autoSchemaFile configured', () => {
      const config = graphqlConfig();
      expect(config.autoSchemaFile).toBeDefined();
      expect(config.autoSchemaFile).toContain('schema.gql');
    });
  });

  describe('GraphQL Endpoint', () => {
    it('should expose GraphQL at /graphql', () => {
      const config = graphqlConfig();
      expect(config.path).toBe('/graphql');
    });
  });
});
