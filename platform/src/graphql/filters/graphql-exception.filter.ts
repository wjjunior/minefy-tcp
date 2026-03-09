import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { GqlExceptionFilter } from '@nestjs/graphql';
import { GraphQLError } from 'graphql';
import {
  BaseException,
  ValidationException,
  ErrorCode,
} from '../../common/errors';

/**
 * Global exception filter para GraphQL
 * Mapeia exceções customizadas e NestJS para GraphQL errors estruturados
 *
 * Funcionalidades:
 * - Reconhece exceções customizadas (BaseException e subclasses)
 * - Mapeia HttpException para códigos GraphQL padronizados
 * - Oculta stack traces e detalhes internos em produção
 * - Log estruturado de erros
 * - Inclui campo 'field' para erros de validação
 */
@Catch()
export class GraphqlExceptionFilter implements GqlExceptionFilter {
  private readonly logger = new Logger(GraphqlExceptionFilter.name);

  catch(exception: unknown): GraphQLError {
    // Se já é um GraphQLError, passa direto
    if (exception instanceof GraphQLError) {
      return exception;
    }

    // Exceções customizadas do sistema (BaseException e subclasses)
    if (exception instanceof BaseException) {
      return this.handleBaseException(exception);
    }

    // HttpException padrão do NestJS
    if (exception instanceof HttpException) {
      return this.handleHttpException(exception);
    }

    // Erros desconhecidos
    return this.handleUnknownError(exception);
  }

  /**
   * Trata exceções customizadas do sistema (BaseException e subclasses)
   */
  private handleBaseException(exception: BaseException): GraphQLError {
    const isDev = process.env.NODE_ENV === 'development';

    this.logger.warn(
      `[${exception.errorCode}] ${exception.message}`,
      exception instanceof ValidationException
        ? JSON.stringify(exception.fieldErrors)
        : (isDev ? exception.stack : undefined),
    );

    const extensions: Record<string, unknown> = {
      code: exception.errorCode,
      statusCode: exception.getStatus(),
    };

    // Para ValidationException, inclui informações de campo
    if (exception instanceof ValidationException) {
      extensions.fields = exception.fieldErrors;
    }

    // Inclui details adicionais se existirem
    if (exception.details) {
      const { fields, ...otherDetails } = exception.details;
      if (!extensions.fields && fields) {
        extensions.fields = fields;
      }
      Object.assign(extensions, otherDetails);
    }

    return new GraphQLError(exception.message, {
      extensions,
    });
  }

  /**
   * Trata HttpException padrão do NestJS (BadRequest, NotFound, etc.)
   */
  private handleHttpException(exception: HttpException): GraphQLError {
    const status = exception.getStatus();
    const response = exception.getResponse();
    const isDev = process.env.NODE_ENV === 'development';

    // Extrair mensagem
    let message: string;
    const extensions: Record<string, unknown> = {
      code: this.mapHttpStatusToErrorCode(status),
      statusCode: status,
    };

    if (typeof response === 'object' && response !== null) {
      const resp = response as Record<string, unknown>;
      // class-validator retorna { message: string[] }
      if (Array.isArray(resp.message)) {
        message = 'Erro de validação nos dados enviados';
        extensions.fields = (resp.message as string[]).map((msg: string) => ({
          field: this.extractFieldFromMessage(msg),
          message: msg,
        }));
      } else {
        message = (resp.message as string) || exception.message;
      }
    } else {
      message = typeof response === 'string' ? response : exception.message;
    }

    this.logger.warn(
      `[HTTP ${status}] ${message}`,
      extensions.fields ? JSON.stringify(extensions.fields) : undefined,
    );

    return new GraphQLError(message, { extensions });
  }

  /**
   * Trata erros desconhecidos/não tratados
   */
  private handleUnknownError(exception: unknown): GraphQLError {
    const isDev = process.env.NODE_ENV === 'development';
    const error = exception instanceof Error ? exception : new Error(String(exception));

    this.logger.error(
      `[INTERNAL_ERROR] ${error.message}`,
      error.stack,
    );

    return new GraphQLError(
      isDev ? error.message : 'Erro interno do servidor',
      {
        extensions: {
          code: ErrorCode.INTERNAL_ERROR,
          statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
          ...(isDev && { stackTrace: error.stack }),
        },
      },
    );
  }

  /**
   * Mapeia status HTTP para ErrorCode padronizado
   */
  private mapHttpStatusToErrorCode(status: number): ErrorCode {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return ErrorCode.VALIDATION_ERROR;
      case HttpStatus.UNAUTHORIZED:
        return ErrorCode.UNAUTHORIZED;
      case HttpStatus.FORBIDDEN:
        return ErrorCode.FORBIDDEN;
      case HttpStatus.NOT_FOUND:
        return ErrorCode.NOT_FOUND;
      case HttpStatus.UNPROCESSABLE_ENTITY:
        return ErrorCode.BUSINESS_ERROR;
      default:
        return ErrorCode.INTERNAL_ERROR;
    }
  }

  /**
   * Tenta extrair o nome do campo a partir da mensagem de validação
   * Ex: "name should not be empty" → "name"
   */
  private extractFieldFromMessage(message: string): string {
    const firstWord = message.split(' ')[0];
    return firstWord ?? 'unknown';
  }
}
