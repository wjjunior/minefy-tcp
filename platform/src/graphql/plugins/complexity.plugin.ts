import { GraphQLError } from 'graphql';
import { getComplexity, simpleEstimator, fieldExtensionsEstimator } from 'graphql-query-complexity';

/**
 * Plugin Apollo que implementa Query Complexity Analysis
 * Previne queries muito caras que poderiam causar DoS
 * 
 * Implementação: este plugin será registrado no Apollo Server
 * para analisar a complexidade de cada query GraphQL antes da execução
 */
export class ComplexityPlugin {
  // Limite padrão de complexidade da query
  private readonly MAX_QUERY_COMPLEXITY = 1000;

  /**
   * Método chamado para cada request GraphQL
   * Calcula a complexidade e rejeita se exceder o limite
   */
  requestDidResolveOperation = async (requestContext: any) => {
    const { document, operationName } = requestContext;

    try {
      // Calcula a complexidade da query
      const complexity = getComplexity({
        schema: requestContext.schema,
        operationName: operationName || undefined,
        query: document,
        variables: requestContext.request.variables || {},
        estimators: [
          fieldExtensionsEstimator(),
          simpleEstimator({ defaultComplexity: 1 }),
        ],
      });

      // Valida se está dentro do limite
      if (complexity > this.MAX_QUERY_COMPLEXITY) {
        throw new GraphQLError(
          `Query too complex: ${complexity} (max: ${this.MAX_QUERY_COMPLEXITY})`,
          {
            extensions: {
              code: 'QUERY_TOO_COMPLEX',
              complexity,
              maxAllowed: this.MAX_QUERY_COMPLEXITY,
            },
          },
        );
      }

      // Log em DEV
      if (process.env.NODE_ENV === 'development') {
        console.log(
          `[GraphQL Complexity] Operation: ${operationName || 'anonymous'}, Complexity: ${complexity}`,
        );
      }
    } catch (error) {
      // Se erro ao calcular complexidade, deixa passar (melhor fail-open)
      if (!(error instanceof GraphQLError)) {
        console.warn('[GraphQL Complexity] Error calculating complexity:', error);
      } else {
        throw error;
      }
    }
  };
}
