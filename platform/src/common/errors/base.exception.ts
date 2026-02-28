import { HttpException, HttpStatus } from '@nestjs/common';
import { ErrorCode } from './error-codes';

/**
 * Exceção base para todas as exceções customizadas do sistema.
 * Estende HttpException para compatibilidade com NestJS.
 */
export class BaseException extends HttpException {
  public readonly errorCode: ErrorCode;

  constructor(
    message: string,
    errorCode: ErrorCode,
    statusCode: HttpStatus,
    public readonly details?: Record<string, unknown>,
  ) {
    super(
      {
        message,
        code: errorCode,
        statusCode,
        ...details,
      },
      statusCode,
    );
    this.errorCode = errorCode;
  }
}
