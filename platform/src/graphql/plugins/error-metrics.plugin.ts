import { Logger } from '@nestjs/common';
import { ApolloServerPlugin, GraphQLRequestListener, BaseContext } from '@apollo/server';
import { GraphQLFormattedError } from 'graphql';
import { ErrorCode } from '../../common/errors';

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

interface RecordedResponse {
  errors?: readonly GraphQLFormattedError[];
  operationName?: string | null;
}

export class ErrorMetricsPlugin implements ApolloServerPlugin<BaseContext> {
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

  async requestDidStart(): Promise<GraphQLRequestListener<BaseContext>> {
    const self = this;
    return {
      async willSendResponse(requestContext) {
        const body = requestContext.response.body;
        const errors =
          body.kind === 'single' ? body.singleResult.errors : undefined;
        await self.willSendResponse({
          errors,
          operationName: requestContext.operationName,
        });
      },
    };
  }

  async willSendResponse(requestContext: RecordedResponse): Promise<void> {
    const { errors, operationName } = requestContext;

    if (!errors || errors.length === 0) return;

    for (const error of errors) {
      const code = error.extensions?.code as string | undefined;
      this.metrics.total++;

      if (code && code in this.metrics) {
        const key = code as keyof ErrorMetrics;
        this.metrics[key] = (this.metrics[key] as number) + 1;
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
  }

  getMetrics(): Readonly<ErrorMetrics> {
    return { ...this.metrics };
  }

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
