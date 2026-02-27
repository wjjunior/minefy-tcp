import {
  Catch,
  HttpException,
  HttpStatus,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { GqlExceptionFilter } from '@nestjs/graphql';
import { GraphQLError } from 'graphql';

/**
 * Global exception filter para GraphQL
 * Mapeia exceções NestJS para GraphQL errors estruturados
 */
@Catch()
export class GraphqlExceptionFilter implements GqlExceptionFilter {
  catch(exception: any, host: any) {
    // Se já é um GraphQLError, passa direto
    if (exception instanceof GraphQLError) {
      return exception;
    }

    // Tratamento para HttpException e subclasses
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const response = exception.getResponse() as any;

      return new GraphQLError(
        response.message || exception.message,
        {
          originalError: exception,
          extensions: {
            code: this.getGraphQLErrorCode(status),
            status,
            ...(typeof response === 'object' && response),
          },
        },
      );
    }

    // Tratamento para ValidationError do class-validator
    if (exception.isValidation) {
      const errors = Object.values(exception.getConstraints()).flat();

      return new GraphQLError('Validation error', {
        originalError: exception,
        extensions: {
          code: 'BAD_USER_INPUT',
          status: HttpStatus.BAD_REQUEST,
          validationErrors: errors,
        },
      });
    }

    // Para erros desconhecidos, retorna erro genérico
    const isDev = process.env.NODE_ENV === 'development';

    return new GraphQLError(
      isDev ? exception.message : 'Internal Server Error',
      {
        originalError: isDev ? exception : undefined,
        extensions: {
          code: 'INTERNAL_SERVER_ERROR',
          status: HttpStatus.INTERNAL_SERVER_ERROR,
        },
      },
    );
  }

  /**
   * Mapeia status HTTP para códigos GraphQL padrão
   */
  private getGraphQLErrorCode(status: number): string {
    switch (status) {
      case HttpStatus.BAD_REQUEST:
        return 'BAD_USER_INPUT';
      case HttpStatus.UNAUTHORIZED:
        return 'UNAUTHENTICATED';
      case HttpStatus.FORBIDDEN:
        return 'FORBIDDEN';
      case HttpStatus.NOT_FOUND:
        return 'NOT_FOUND';
      case HttpStatus.CONFLICT:
        return 'CONFLICT';
      case HttpStatus.TOO_MANY_REQUESTS:
        return 'RATE_LIMIT_EXCEEDED';
      case HttpStatus.INTERNAL_SERVER_ERROR:
      default:
        return 'INTERNAL_SERVER_ERROR';
    }
  }
}
