import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

/**
 * Valida CNPJ brasileiro seguindo regras oficiais:
 * - 14 dígitos numéricos
 * - Aceita formato com pontuação (XX.XXX.XXX/XXXX-XX)
 * - Rejeita sequências repetidas (00.000.000/0000-00)
 * - Valida dígitos verificadores
 */
@ValidatorConstraint({ name: 'isCnpj', async: false })
export class IsCnpjConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (typeof value !== 'string') return false;

    // Remove caracteres de formatação
    const cnpj = value.replace(/[.\-/]/g, '');

    if (cnpj.length !== 14) return false;

    // Rejeita sequências de dígitos repetidos
    if (/^(\d)\1{13}$/.test(cnpj)) return false;

    // Valida dígitos verificadores
    return this.validateDigits(cnpj);
  }

  defaultMessage(): string {
    return 'CNPJ inválido';
  }

  private validateDigits(cnpj: string): boolean {
    const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

    // Primeiro dígito verificador
    let sum = 0;
    for (let i = 0; i < 12; i++) {
      sum += parseInt(cnpj[i]!, 10) * weights1[i]!;
    }
    let remainder = sum % 11;
    const digit1 = remainder < 2 ? 0 : 11 - remainder;

    if (parseInt(cnpj[12]!, 10) !== digit1) return false;

    // Segundo dígito verificador
    sum = 0;
    for (let i = 0; i < 13; i++) {
      sum += parseInt(cnpj[i]!, 10) * weights2[i]!;
    }
    remainder = sum % 11;
    const digit2 = remainder < 2 ? 0 : 11 - remainder;

    return parseInt(cnpj[13]!, 10) === digit2;
  }
}

/**
 * Decorator para validar CNPJ brasileiro.
 * Aceita formato com ou sem pontuação.
 *
 * @example
 * ```ts
 * @IsCNPJ()
 * cnpj: string;
 * ```
 */
export function IsCNPJ(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsCnpjConstraint,
    });
  };
}
