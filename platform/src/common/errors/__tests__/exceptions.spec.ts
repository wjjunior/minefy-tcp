import { HttpStatus } from '@nestjs/common';
import {
  BaseException,
  BusinessException,
  ValidationException,
  AuthenticationException,
  AuthorizationException,
  NotFoundException,
  ErrorCode,
  ERROR_MESSAGES,
} from '../index';

describe('Custom Exceptions', () => {
  describe('BaseException', () => {
    it('should create with error code and status', () => {
      const exception = new BaseException(
        'Test error',
        ErrorCode.INTERNAL_ERROR,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );

      expect(exception).toBeInstanceOf(BaseException);
      expect(exception.errorCode).toBe(ErrorCode.INTERNAL_ERROR);
      expect(exception.getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(exception.message).toBe('Test error');
    });

    it('should include details when provided', () => {
      const details = { reason: 'test' };
      const exception = new BaseException(
        'With details',
        ErrorCode.BUSINESS_ERROR,
        HttpStatus.UNPROCESSABLE_ENTITY,
        details,
      );

      expect(exception.details).toEqual(details);
    });

    it('should produce a proper response object', () => {
      const exception = new BaseException(
        'Test',
        ErrorCode.INTERNAL_ERROR,
        HttpStatus.INTERNAL_SERVER_ERROR,
      );

      const response = exception.getResponse() as Record<string, unknown>;
      expect(response.message).toBe('Test');
      expect(response.code).toBe(ErrorCode.INTERNAL_ERROR);
      expect(response.statusCode).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    });
  });

  describe('BusinessException', () => {
    it('should use default message from ERROR_MESSAGES', () => {
      const exception = new BusinessException();

      expect(exception.errorCode).toBe(ErrorCode.BUSINESS_ERROR);
      expect(exception.getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
      expect(exception.message).toBe(ERROR_MESSAGES[ErrorCode.BUSINESS_ERROR]);
    });

    it('should use custom message when provided', () => {
      const exception = new BusinessException('Limite de veículos excedido');

      expect(exception.message).toBe('Limite de veículos excedido');
      expect(exception.errorCode).toBe(ErrorCode.BUSINESS_ERROR);
    });

    it('should include details', () => {
      const exception = new BusinessException('Limite excedido', {
        maxVehicles: 10,
        currentCount: 10,
      });

      expect(exception.details).toEqual({
        maxVehicles: 10,
        currentCount: 10,
      });
    });
  });

  describe('ValidationException', () => {
    it('should include field errors', () => {
      const fieldErrors = [
        { field: 'email', message: 'E-mail inválido', value: 'invalid' },
        { field: 'name', message: 'Nome é obrigatório' },
      ];

      const exception = new ValidationException(fieldErrors);

      expect(exception.errorCode).toBe(ErrorCode.VALIDATION_ERROR);
      expect(exception.getStatus()).toBe(HttpStatus.BAD_REQUEST);
      expect(exception.fieldErrors).toEqual(fieldErrors);
      expect(exception.message).toBe(ERROR_MESSAGES[ErrorCode.VALIDATION_ERROR]);
    });

    it('should use custom message', () => {
      const exception = new ValidationException(
        [{ field: 'cnpj', message: 'CNPJ inválido' }],
        'Dados do formulário inválidos',
      );

      expect(exception.message).toBe('Dados do formulário inválidos');
      expect(exception.fieldErrors).toHaveLength(1);
    });

    it('should include fields in details', () => {
      const fieldErrors = [{ field: 'name', message: 'obrigatório' }];
      const exception = new ValidationException(fieldErrors);

      const response = exception.getResponse() as Record<string, unknown>;
      expect(response.fields).toEqual(fieldErrors);
    });
  });

  describe('AuthenticationException', () => {
    it('should use default message', () => {
      const exception = new AuthenticationException();

      expect(exception.errorCode).toBe(ErrorCode.UNAUTHORIZED);
      expect(exception.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
      expect(exception.message).toBe(ERROR_MESSAGES[ErrorCode.UNAUTHORIZED]);
    });

    it('should use custom message', () => {
      const exception = new AuthenticationException('Token expirado');

      expect(exception.message).toBe('Token expirado');
    });
  });

  describe('AuthorizationException', () => {
    it('should use default message', () => {
      const exception = new AuthorizationException();

      expect(exception.errorCode).toBe(ErrorCode.FORBIDDEN);
      expect(exception.getStatus()).toBe(HttpStatus.FORBIDDEN);
      expect(exception.message).toBe(ERROR_MESSAGES[ErrorCode.FORBIDDEN]);
    });

    it('should accept custom message and details', () => {
      const exception = new AuthorizationException(
        'Apenas administradores podem acessar',
        { requiredRole: 'ADMIN' },
      );

      expect(exception.message).toBe('Apenas administradores podem acessar');
      expect(exception.details).toEqual({ requiredRole: 'ADMIN' });
    });
  });

  describe('NotFoundException', () => {
    it('should use default message without resource', () => {
      const exception = new NotFoundException();

      expect(exception.errorCode).toBe(ErrorCode.NOT_FOUND);
      expect(exception.getStatus()).toBe(HttpStatus.NOT_FOUND);
      expect(exception.message).toBe(ERROR_MESSAGES[ErrorCode.NOT_FOUND]);
    });

    it('should format message with resource name', () => {
      const exception = new NotFoundException('Operação');

      expect(exception.message).toBe('Operação não encontrado(a)');
    });

    it('should include details', () => {
      const exception = new NotFoundException('Veículo', { id: 42 });

      expect(exception.message).toBe('Veículo não encontrado(a)');
      expect(exception.details).toEqual({ id: 42 });
    });
  });

  describe('Inheritance', () => {
    it('all custom exceptions should extend BaseException', () => {
      expect(new BusinessException()).toBeInstanceOf(BaseException);
      expect(new ValidationException([])).toBeInstanceOf(BaseException);
      expect(new AuthenticationException()).toBeInstanceOf(BaseException);
      expect(new AuthorizationException()).toBeInstanceOf(BaseException);
      expect(new NotFoundException()).toBeInstanceOf(BaseException);
    });

    it('all custom exceptions should be instances of HttpException', () => {
      const { HttpException } = require('@nestjs/common');

      expect(new BusinessException()).toBeInstanceOf(HttpException);
      expect(new ValidationException([])).toBeInstanceOf(HttpException);
      expect(new AuthenticationException()).toBeInstanceOf(HttpException);
      expect(new AuthorizationException()).toBeInstanceOf(HttpException);
      expect(new NotFoundException()).toBeInstanceOf(HttpException);
    });
  });
});
