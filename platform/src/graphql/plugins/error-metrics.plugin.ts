import { Logger } from '@nestjs/common';
import { ErrorCode } from '../../common/errors';

/**
 * Contadores de erros por tipo para métricas.
 * Em produção, esses contadores podem ser exportados para Sentry/Datadog.
 */
export interface ErrorMetrics {
  [ErrorCode.VALIDATION_ERROR]: number;
  [ErrorCode.UNAUTHORIZED]: number;
  [ErrorCode.FORBIDDEN]: number;
  [ErrorCode.NOT_FOUND]: number;
  [ErrorCode.BUSINESS_ERROR]: number;
  [ErrorCode.INTERNAL_ERROR]: number;
  unknown: number;
  total: number;
}

/**
 * Plugin Apollo para coleta de métricas de erros GraphQL.
 *
 * Funcionalidades:
 * - Contador de erros por tipo (ErrorCode)
 * - Logging estruturado de erros com contexto da operação
 * - Métricas acessíveis via getMetrics() para exportação
 * - Reset de métricas via resetMetrics()
 */
export class ErrorMetricsPlugin {
  private readonly logger = new Logger(ErrorMetricsPlugin.name);

  private metrics: ErrorMetrics = {
    [ErrorCode.VALIDATION_ERROR]: 0,
    [ErrorCode.UNAUTHORIZED]: 0,
    [ErrorCode.FORBIDDEN]: 0,
    [ErrorCode.NOT_FOUND]: 0,
    [ErrorCode.BUSINESS_ERROR]: 0,
    [ErrorCode.INTERNAL_ERROR]: 0,
    unknown: 0,
    total: 0,
  };

  /**
   * Hook executado após cada request GraphQL.
   * Analisa erros na resposta e atualiza contadores.
   */
  willSendResponse = async (requestContext: any) => {
    const { errors, operationName } = requestContext;

    if (!errors || errors.length === 0) return;

    for (const error of errors) {
      const code = error.extensions?.code as string | undefined;
      this.metrics.total++;

      if (code && code in this.metrics) {
        (this.metrics as any)[code]++;
      } else {
        this.metrics.unknown++;
      }

      this.logger.warn({
        message: 'GraphQL Error',
        errorCode: code ?? 'UNKNOWN',
        errorMessage: error.message,
        operationName: operationName ?? 'anonymous',
        path: error.path,
        timestamp: new Date().toISOString(),
      });
    }
  };

  /**
   * Retorna snapshot das métricas atuais
   */
  getMetrics(): Readonly<ErrorMetrics> {
    return { ...this.metrics };
  }

  /**
   * Reseta todos os contadores
   */
  resetMetrics(): void {
    this.metrics = {
      [ErrorCode.VALIDATION_ERROR]: 0,
      [ErrorCode.UNAUTHORIZED]: 0,
      [ErrorCode.FORBIDDEN]: 0,
      [ErrorCode.NOT_FOUND]: 0,
      [ErrorCode.BUSINESS_ERROR]: 0,
      [ErrorCode.INTERNAL_ERROR]: 0,
      unknown: 0,
      total: 0,
    };
  }
}
