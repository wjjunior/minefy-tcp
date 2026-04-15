import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { ApolloServerPlugin } from '@apollo/server';
import { join } from 'path';
import { Request, Response } from 'express';
import { GraphQLError, GraphQLFormattedError } from 'graphql';
import { ComplexityPlugin } from './plugins/complexity.plugin';
import { ErrorMetricsPlugin } from './plugins/error-metrics.plugin';
import { DataloaderService } from './loaders/dataloader.service';

export const graphqlConfig = (dataloaderService?: DataloaderService): ApolloDriverConfig => {
  const isDev = process.env.NODE_ENV === 'development';

  const config: ApolloDriverConfig = {
    driver: ApolloDriver,
    autoSchemaFile: join(process.cwd(), 'src', 'schema.gql'),
    sortSchema: true,
    path: '/graphql',
    introspection: isDev,
    debug: isDev,
    installSubscriptionHandlers: true,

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

      return {
        message: formatted.message,
        extensions: {
          code: formatted.extensions?.code ?? 'INTERNAL_SERVER_ERROR',
        },
      };
    },

    context: ({ req, res }: { req: Request; res: Response }) => ({
      req,
      res,
      // Per-request DataLoaders so the cache never bridges tenants.
      loaders: dataloaderService?.createLoaders(),
    }),

    allowBatchedHttpRequests: true,

    plugins: [
      new ComplexityPlugin() as unknown as ApolloServerPlugin,
      new ErrorMetricsPlugin() as unknown as ApolloServerPlugin,
    ],
  };

  return config;
};
