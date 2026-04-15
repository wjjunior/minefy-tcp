import { ApolloServerPlugin, GraphQLRequestListener, BaseContext } from '@apollo/server';
import { GraphQLError } from 'graphql';
import { getComplexity, simpleEstimator, fieldExtensionsEstimator } from 'graphql-query-complexity';

export class ComplexityPlugin implements ApolloServerPlugin<BaseContext> {
  private readonly MAX_QUERY_COMPLEXITY = 1000;

  async requestDidStart(): Promise<GraphQLRequestListener<BaseContext>> {
    const maxComplexity = this.MAX_QUERY_COMPLEXITY;
    return {
      async didResolveOperation(requestContext) {
        const { document, operationName, request, schema } = requestContext;
        try {
          const complexity = getComplexity({
            schema,
            operationName: operationName ?? undefined,
            query: document,
            variables: request.variables ?? {},
            estimators: [
              fieldExtensionsEstimator(),
              simpleEstimator({ defaultComplexity: 1 }),
            ],
          });

          if (complexity > maxComplexity) {
            throw new GraphQLError(
              `Query too complex: ${complexity} (max: ${maxComplexity})`,
              {
                extensions: {
                  code: 'QUERY_TOO_COMPLEX',
                  complexity,
                  maxAllowed: maxComplexity,
                },
              },
            );
          }

          if (process.env.NODE_ENV === 'development') {
            console.log(
              `[GraphQL Complexity] Operation: ${operationName ?? 'anonymous'}, Complexity: ${complexity}`,
            );
          }
        } catch (error) {
          if (error instanceof GraphQLError) {
            throw error;
          }
          console.warn('[GraphQL Complexity] Error calculating complexity:', error);
        }
      },
    };
  }
}
