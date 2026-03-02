import { Module } from '@nestjs/common';
import { GraphQLModule as NestGraphQLModule } from '@nestjs/graphql';
import { ApolloDriver } from '@nestjs/apollo';
import { graphqlConfig } from './graphql.config';
import { GraphqlExceptionFilter } from './filters/graphql-exception.filter';
import { ComplexityPlugin } from './plugins/complexity.plugin';
import { HealthResolver } from './resolvers/health.resolver';
import { DataloaderModule } from './loaders/dataloader.module';
import { DataloaderService } from './loaders/dataloader.service';

/**
 * GraphQL Module
 * Centraliza toda a configuração do GraphQL/Apollo Server
 *
 * Features:
 * - Code-first approach com decorators
 * - Schema gerado automaticamente em schema.gql
 * - Playground habilitado apenas em DEV
 * - Subscriptions via WebSocket
 * - Exception handling customizado
 * - Query complexity limits
 * - Introspection apenas em DEV
 * - DataLoader para N+1 query optimization
 */
@Module({
  imports: [
    DataloaderModule,
    NestGraphQLModule.forRootAsync({
      driver: ApolloDriver,
      imports: [DataloaderModule],
      inject: [DataloaderService],
      useFactory: (dataloaderService: DataloaderService) => graphqlConfig(dataloaderService),
    }),
  ],
  providers: [
    GraphqlExceptionFilter,
    ComplexityPlugin,
    HealthResolver,
  ],
  exports: [NestGraphQLModule],
})
export class GraphqlModule {}
