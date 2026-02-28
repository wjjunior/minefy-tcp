import { HttpStatus } from '@nestjs/common';
import { BaseException } from './base.exception';
import { ErrorCode, ERROR_MESSAGES } from './error-codes';

/**
 * Exceção para erros de autenticação.
 * Usuário não está autenticado ou token inválido/expirado.
 */
export class AuthenticationException extends BaseException {
  constructor(message?: string, details?: Record<string, unknown>) {
    super(
      message ?? ERROR_MESSAGES[ErrorCode.UNAUTHORIZED],
      ErrorCode.UNAUTHORIZED,
      HttpStatus.UNAUTHORIZED,
      details,
    );
  }
}
