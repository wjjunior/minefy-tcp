import { ValidationPipe, ValidationError as ClassValidatorError } from '@nestjs/common';
import { ValidationException, FieldError } from '../errors';

/**
 * Mensagens de validação em pt-BR para class-validator
 */
const VALIDATION_MESSAGES_PTBR: Record<string, (field: string, constraints?: Record<string, unknown>) => string> = {
  isNotEmpty: (field) => `${field} não pode ser vazio`,
  isString: (field) => `${field} deve ser uma string`,
  isNumber: (field) => `${field} deve ser um número`,
  isInt: (field) => `${field} deve ser um número inteiro`,
  isEmail: (field) => `${field} deve ser um e-mail válido`,
  minLength: (field, c) => `${field} deve ter no mínimo ${c?.min ?? ''} caracteres`,
  maxLength: (field, c) => `${field} deve ter no máximo ${c?.max ?? ''} caracteres`,
  min: (field, c) => `${field} deve ser no mínimo ${c?.min ?? ''}`,
  max: (field, c) => `${field} deve ser no máximo ${c?.max ?? ''}`,
  isEnum: (field) => `${field} contém um valor inválido`,
  matches: (field) => `${field} está em formato inválido`,
  isBoolean: (field) => `${field} deve ser verdadeiro ou falso`,
  isArray: (field) => `${field} deve ser uma lista`,
  isObject: (field) => `${field} deve ser um objeto`,
  isOptional: () => '',
  isUuid: (field) => `${field} deve ser um UUID válido`,
  isDate: (field) => `${field} deve ser uma data válida`,
  isPositive: (field) => `${field} deve ser um número positivo`,
  arrayMinSize: (field, c) => `${field} deve ter no mínimo ${c?.min ?? ''} itens`,
  arrayMaxSize: (field, c) => `${field} deve ter no máximo ${c?.max ?? ''} itens`,
  isCnpj: (field) => `${field} deve ser um CNPJ válido`,
  isValidGeoJson: (field) => `${field} deve ser um GeoJSON válido`,
  isValidTimezone: (field) => `${field} deve ser um timezone válido (ex: America/Sao_Paulo)`,
};

/**
 * Traduz uma constraint do class-validator para pt-BR
 */
function translateConstraint(
  field: string,
  constraintKey: string,
  constraintValue: string,
  constraints?: Record<string, unknown>,
): string {
  const translator = VALIDATION_MESSAGES_PTBR[constraintKey];
  if (translator) {
    return translator(field, constraints);
  }
  // Fallback: retorna a mensagem original do class-validator
  return constraintValue;
}

/**
 * Extrai FieldError[] recursivamente de ValidationError do class-validator
 */
function extractFieldErrors(
  errors: ClassValidatorError[],
  parentField = '',
): FieldError[] {
  const fieldErrors: FieldError[] = [];

  for (const error of errors) {
    const field = parentField
      ? `${parentField}.${error.property}`
      : error.property;

    if (error.constraints) {
      for (const [key, message] of Object.entries(error.constraints)) {
        fieldErrors.push({
          field,
          message: translateConstraint(field, key, message),
          value: error.value,
        });
      }
    }

    // Erros aninhados (ValidateNested)
    if (error.children && error.children.length > 0) {
      fieldErrors.push(...extractFieldErrors(error.children, field));
    }
  }

  return fieldErrors;
}

/**
 * ValidationPipe global configurado com mensagens em pt-BR.
 * Lança ValidationException ao invés de BadRequestException.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors: ClassValidatorError[]) => {
      const fieldErrors = extractFieldErrors(errors);
      return new ValidationException(fieldErrors);
    },
  });
}
