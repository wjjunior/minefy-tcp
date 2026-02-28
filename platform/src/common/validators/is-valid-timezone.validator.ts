import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

/**
 * Lista de timezones IANA válidas (fusos brasileiros e principais internacionais).
 * Usa Intl.supportedValuesOf quando disponível (Node.js 18+).
 */
function getValidTimezones(): Set<string> {
  try {
    // Node.js 18+ suporta Intl.supportedValuesOf
    if (typeof Intl !== 'undefined' && 'supportedValuesOf' in Intl) {
      return new Set((Intl as any).supportedValuesOf('timeZone'));
    }
  } catch {
    // fallback
  }

  // Fallback: valida tentando criar um DateTimeFormat
  return new Set();
}

const VALID_TIMEZONES = getValidTimezones();

/**
 * Valida se uma string é um timezone IANA válido.
 * Exemplos: "America/Sao_Paulo", "America/Manaus", "UTC"
 */
@ValidatorConstraint({ name: 'isValidTimezone', async: false })
export class IsValidTimezoneConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (typeof value !== 'string') return false;
    if (value.length === 0) return false;

    // Se temos a lista via Intl, usa como base mas também aceita via DateTimeFormat
    if (VALID_TIMEZONES.size > 0 && VALID_TIMEZONES.has(value)) {
      return true;
    }

    // Fallback: tenta criar um DateTimeFormat (cobre UTC e outros aliases)
    try {
      Intl.DateTimeFormat(undefined, { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }

  defaultMessage(): string {
    return 'Timezone inválido. Use o formato IANA (ex: America/Sao_Paulo)';
  }
}

/**
 * Decorator para validar timezone IANA.
 *
 * @example
 * ```ts
 * @IsValidTimezone()
 * timezone: string;
 * ```
 */
export function IsValidTimezone(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsValidTimezoneConstraint,
    });
  };
}
