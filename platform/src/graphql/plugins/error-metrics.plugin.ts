import { GraphQLError } from 'graphql';

/**
 * Plugin Apollo que captura e loga métricas de erros GraphQL
 * Útil para monitoramento e debugging
 */
export class ErrorMetricsPlugin {
  /**
   * Método chamado quando há erro na operação GraphQL
   */
  didEncounterErrors = async (requestContext: any) => {
    const { errors, operationName, request } = requestContext;
    
    for (const error of errors) {
      // Log do erro para métricas
      const errorInfo = {
        operation: operationName || 'anonymous',
        message: error.message,
        code: error.extensions?.code || 'UNKNOWN_ERROR',
        path: error.path,
        timestamp: new Date().toISOString(),
      };

      // Em produção, aqui poderia enviar para um serviço de métricas
      if (process.env.NODE_ENV === 'production') {
        // TODO: Enviar para serviço de métricas (DataDog, NewRelic, etc.)
        console.error('[GraphQL Error Metrics]', JSON.stringify(errorInfo));
      } else {
        console.error('[GraphQL Error]', errorInfo);
      }
    }
  };
}
