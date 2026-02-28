import {
  HttpException,
  HttpStatus,
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { GraphQLError } from 'graphql';
import { GraphqlExceptionFilter } from '../graphql-exception.filter';
import {
  BusinessException,
  ValidationException,
  AuthenticationException,
  AuthorizationException,
  NotFoundException,
  ErrorCode,
} from '../../../common/errors';

describe('GraphqlExceptionFilter', () => {
  let filter: GraphqlExceptionFilter;
  const originalEnv = process.env.NODE_ENV;

  beforeEach(() => {
    filter = new GraphqlExceptionFilter();
    process.env.NODE_ENV = 'development';
  });

  afterEach(() => {
    process.env.NODE_ENV = originalEnv;
  });

  describe('GraphQLError passthrough', () => {
    it('should pass through GraphQLError as-is', () => {
      const error = new GraphQLError('already graphql');
      const result = filter.catch(error);

      expect(result).toBe(error);
    });
  });

  describe('Custom exceptions (BaseException)', () => {
    it('should handle BusinessException', () => {
      const exception = new BusinessException('Limite excedido');
      const result = filter.catch(exception);

      expect(result).toBeInstanceOf(GraphQLError);
      expect(result.message).toBe('Limite excedido');
      expect(result.extensions.code).toBe(ErrorCode.BUSINESS_ERROR);
      expect(result.extensions.statusCode).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    });

    it('should handle ValidationException with field errors', () => {
      const fieldErrors = [
        { field: 'email', message: 'E-mail inválido', value: 'bad' },
        { field: 'name', message: 'Nome obrigatório' },
      ];
      const exception = new ValidationException(fieldErrors);
      const result = filter.catch(exception);

      expect(result).toBeInstanceOf(GraphQLError);
      expect(result.extensions.code).toBe(ErrorCode.VALIDATION_ERROR);
      expect(result.extensions.fields).toEqual(fieldErrors);
    });

    it('should handle AuthenticationException', () => {
      const exception = new AuthenticationException();
      const result = filter.catch(exception);

      expect(result.extensions.code).toBe(ErrorCode.UNAUTHORIZED);
      expect(result.extensions.statusCode).toBe(HttpStatus.UNAUTHORIZED);
    });

    it('should handle AuthorizationException', () => {
      const exception = new AuthorizationException();
      const result = filter.catch(exception);

      expect(result.extensions.code).toBe(ErrorCode.FORBIDDEN);
      expect(result.extensions.statusCode).toBe(HttpStatus.FORBIDDEN);
    });

    it('should handle NotFoundException', () => {
      const exception = new NotFoundException('Veículo');
      const result = filter.catch(exception);

      expect(result.message).toBe('Veículo não encontrado(a)');
      expect(result.extensions.code).toBe(ErrorCode.NOT_FOUND);
      expect(result.extensions.statusCode).toBe(HttpStatus.NOT_FOUND);
    });

    it('should include details from BusinessException', () => {
      const exception = new BusinessException('Erro', { maxLimit: 100 });
      const result = filter.catch(exception);

      expect(result.extensions.maxLimit).toBe(100);
    });
  });

  describe('NestJS HttpException handling', () => {
    it('should handle BadRequestException', () => {
      const exception = new BadRequestException('Invalid input');
      const result = filter.catch(exception);

      expect(result).toBeInstanceOf(GraphQLError);
      expect(result.extensions.code).toBe(ErrorCode.VALIDATION_ERROR);
      expect(result.extensions.statusCode).toBe(HttpStatus.BAD_REQUEST);
    });

    it('should handle UnauthorizedException', () => {
      const exception = new UnauthorizedException();
      const result = filter.catch(exception);

      expect(result.extensions.code).toBe(ErrorCode.UNAUTHORIZED);
    });

    it('should handle ForbiddenException', () => {
      const exception = new ForbiddenException();
      const result = filter.catch(exception);

      expect(result.extensions.code).toBe(ErrorCode.FORBIDDEN);
    });

    it('should handle class-validator array messages', () => {
      const exception = new BadRequestException({
        message: ['email must be an email', 'name should not be empty'],
        error: 'Bad Request',
        statusCode: 400,
      });
      const result = filter.catch(exception);

      expect(result.message).toBe('Erro de validação nos dados enviados');
      expect(result.extensions.fields).toEqual([
        { field: 'email', message: 'email must be an email' },
        { field: 'name', message: 'name should not be empty' },
      ]);
    });

    it('should handle HttpException with string response', () => {
      const exception = new HttpException('Custom error', HttpStatus.CONFLICT);
      const result = filter.catch(exception);

      expect(result.message).toBe('Custom error');
    });
  });

  describe('Unknown errors', () => {
    it('should expose error message in development', () => {
      process.env.NODE_ENV = 'development';

      const error = new Error('Unexpected database error');
      const result = filter.catch(error);

      expect(result).toBeInstanceOf(GraphQLError);
      expect(result.message).toBe('Unexpected database error');
      expect(result.extensions.code).toBe(ErrorCode.INTERNAL_ERROR);
      expect(result.extensions.stackTrace).toBeDefined();
    });

    it('should hide error message in production', () => {
      process.env.NODE_ENV = 'production';

      const error = new Error('DB connection lost: password=secret123');
      const result = filter.catch(error);

      expect(result.message).toBe('Erro interno do servidor');
      expect(result.extensions.code).toBe(ErrorCode.INTERNAL_ERROR);
      expect(result.extensions.stackTrace).toBeUndefined();
    });

    it('should handle non-Error objects', () => {
      const result = filter.catch('string error');

      expect(result).toBeInstanceOf(GraphQLError);
      expect(result.extensions.code).toBe(ErrorCode.INTERNAL_ERROR);
    });
  });
});
