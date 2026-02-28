import { HttpStatus } from '@nestjs/common';
import { BaseException } from './base.exception';
import { ErrorCode, ERROR_MESSAGES } from './error-codes';

/**
 * Exceção para erros de autorização.
 * Usuário está autenticado mas não tem permissão para a ação.
 */
export class AuthorizationException extends BaseException {
  constructor(message?: string, details?: Record<string, unknown>) {
    super(
      message ?? ERROR_MESSAGES[ErrorCode.FORBIDDEN],
      ErrorCode.FORBIDDEN,
      HttpStatus.FORBIDDEN,
      details,
    );
  }
}
