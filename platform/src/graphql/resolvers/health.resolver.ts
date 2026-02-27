import { Query, Resolver, Field, ObjectType } from '@nestjs/graphql';

/**
 * Type para resposta de health check
 */
@ObjectType({
  description: 'Health check response do GraphQL API',
})
export class HealthResponse {
  @Field(() => String, {
    description: 'Status da API',
  })
  status!: string;

  @Field(() => String, {
    description: 'Timestamp do check',
  })
  timestamp!: string;

  @Field(() => String, {
    description: 'Versão da API',
  })
  version!: string;
}

/**
 * Resolver de health check
 * Usado para validar que GraphQL está funcionando
 */
@Resolver()
export class HealthResolver {
  @Query(() => HealthResponse, {
    description: 'Health check do GraphQL API',
  })
  health(): HealthResponse {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      version: '0.1.0',
    };
  }
}
