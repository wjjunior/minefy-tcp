import { HttpStatus } from '@nestjs/common';
import { BaseException } from './base.exception';
import { ErrorCode, ERROR_MESSAGES } from './error-codes';

export interface FieldError {
  field: string;
  message: string;
  value?: unknown;
}

/**
 * Exceção para erros de validação de input.
 * Inclui informações de campo para facilitar exibição no frontend.
 */
export class ValidationException extends BaseException {
  public readonly fieldErrors: FieldError[];

  constructor(fieldErrors: FieldError[], message?: string) {
    super(
      message ?? ERROR_MESSAGES[ErrorCode.VALIDATION_ERROR],
      ErrorCode.VALIDATION_ERROR,
      HttpStatus.BAD_REQUEST,
      { fields: fieldErrors },
    );
    this.fieldErrors = fieldErrors;
  }
}
