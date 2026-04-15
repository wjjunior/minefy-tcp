import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { ApolloServerPlugin } from '@apollo/server';
import { join } from 'path';
import { Request, Response } from 'express';
import { GraphQLError, GraphQLFormattedError } from 'graphql';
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
export const graphqlConfig = (dataloaderService?: DataloaderService): ApolloDriverConfig => {
  const isDev = process.env.NODE_ENV === 'development';

  const config: ApolloDriverConfig = {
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
    formatError: (formatted: GraphQLFormattedError, error: unknown): GraphQLFormattedError => {
      if (isDev) {
        const originalError = error instanceof GraphQLError ? error.originalError : undefined;
        return {
          message: formatted.message,
          locations: formatted.locations,
          path: formatted.path,
          extensions: {
            ...formatted.extensions,
            originalError: originalError?.message,
          },
        };
      }

      // Em produção, não exponha detalhes internos
      return {
        message: formatted.message,
        extensions: {
          code: formatted.extensions?.code ?? 'INTERNAL_SERVER_ERROR',
        },
      };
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

    // Plugins Apollo (Query Complexity Check + Error Metrics).
    // The plugin classes implement Apollo's lifecycle hooks structurally;
    // cast through `unknown` so the compiler accepts them as ApolloServerPlugin.
    plugins: [
      new ComplexityPlugin() as unknown as ApolloServerPlugin,
      new ErrorMetricsPlugin() as unknown as ApolloServerPlugin,
    ],
  };

  return config;
};
