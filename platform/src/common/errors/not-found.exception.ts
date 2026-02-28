import { HttpStatus } from '@nestjs/common';
import { BaseException } from './base.exception';
import { ErrorCode, ERROR_MESSAGES } from './error-codes';

/**
 * Exceção para recurso não encontrado.
 * Aceita o nome do recurso para mensagens mais descritivas.
 */
export class NotFoundException extends BaseException {
  constructor(resource?: string, details?: Record<string, unknown>) {
    const message = resource
      ? `${resource} não encontrado(a)`
      : ERROR_MESSAGES[ErrorCode.NOT_FOUND];

    super(message, ErrorCode.NOT_FOUND, HttpStatus.NOT_FOUND, details);
  }
}
