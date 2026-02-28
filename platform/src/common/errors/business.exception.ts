import { HttpStatus } from '@nestjs/common';
import { BaseException } from './base.exception';
import { ErrorCode, ERROR_MESSAGES } from './error-codes';

/**
 * Exceção para violação de regras de negócio.
 *
 * Exemplos:
 * - Operação não pode ser deletada com dispositivos vinculados
 * - Limite de veículos do contrato excedido
 * - Geofence sobrepõe área restrita
 */
export class BusinessException extends BaseException {
  constructor(message?: string, details?: Record<string, unknown>) {
    super(
      message ?? ERROR_MESSAGES[ErrorCode.BUSINESS_ERROR],
      ErrorCode.BUSINESS_ERROR,
      HttpStatus.UNPROCESSABLE_ENTITY,
      details,
    );
  }
}
