import { GqlModuleOptions } from '@nestjs/graphql';
import { ApolloDriver } from '@nestjs/apollo';
import { join } from 'path';
import { Request, Response } from 'express';
import { ComplexityPlugin } from './plugins/complexity.plugin';
import { ErrorMetricsPlugin } from './plugins/error-metrics.plugin';
import { DataloaderService } from './loaders/dataloader.service';

/**
 * GraphQL Configuration
 *
 * Critérios de aceite:
 * - Code-first approach com decorators
 * - Schema gerado automaticamente em schema.gql
 * - Playground habilitado apenas em DEV
 * - GraphQL endpoint: /graphql
 * - Subscriptions habilitadas via WebSocket
 * - Introspection habilitada apenas em DEV
 */
export const graphqlConfig = (dataloaderService?: DataloaderService): GqlModuleOptions => {
  const isDev = process.env.NODE_ENV === 'development';

  const config: any = {
    driver: ApolloDriver,
    autoSchemaFile: join(process.cwd(), 'src', 'schema.gql'),
    sortSchema: true,

    // Endpoint GraphQL
    path: '/graphql',

    // Introspection habilitado APENAS em DEV
    introspection: isDev,

    // Debug logs apenas em DEV
    debug: isDev,

    // WebSocket para subscriptions
    installSubscriptionHandlers: true,

    // Exception handling customizado
    formatError: (error: any) => {
      if (isDev) {
        return {
          message: error.message,
          locations: error.locations,
          path: error.path,
          extensions: error.extensions,
          originalError: error.originalError,
        };
      }

      // Em produção, não exponha detalhes internos
      return {
        message: error.message,
        extensions: {
          code: error.extensions?.code || 'INTERNAL_SERVER_ERROR',
        },
      };
    },

    // CORS habilitado
    cors: {
      origin: isDev ? '*' : process.env.CORS_ORIGIN?.split(',') || [],
      credentials: true,
    },

    context: ({ req, res }: { req: Request; res: Response }) => {
      return {
        req,
        res,
        // Create new loaders for each request to avoid cache pollution
        loaders: dataloaderService?.createLoaders(),
      };
    },

    // Apollo Server options
    allowBatchedHttpRequests: true,

    // Plugins Apollo (Query Complexity Check + Error Metrics)
    plugins: [new ComplexityPlugin(), new ErrorMetricsPlugin()],
  };

  // Adiciona configuração de playground se suportado
  if (isDev) {
    (config as any).apollo = {
      sandbox: isDev,
    };
  }

  return config;
};
