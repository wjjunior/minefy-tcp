import { IsNotEmpty, IsEmail, MinLength, IsEnum, Matches } from 'class-validator';
import { createValidationPipe } from '../validation.pipe';
import { ValidationException } from '../../errors';

enum TestRole {
  ADMIN = 'ADMIN',
  USER = 'USER',
}

class TestDto {
  @IsNotEmpty()
  name!: string;

  @IsEmail()
  email!: string;

  @MinLength(8)
  password!: string;

  @IsEnum(TestRole)
  role!: TestRole;

  @Matches(/^#[0-9A-Fa-f]{6}$/)
  color!: string;
}

describe('ValidationPipe (pt-BR)', () => {
  let pipe: ReturnType<typeof createValidationPipe>;

  beforeEach(() => {
    pipe = createValidationPipe();
  });

  it('should be defined', () => {
    expect(pipe).toBeDefined();
  });

  it('should pass valid data', async () => {
    const value = {
      name: 'João',
      email: 'joao@test.com',
      password: '12345678',
      role: 'ADMIN',
      color: '#FF0000',
    };

    const result = await pipe.transform(value, {
      type: 'body',
      metatype: TestDto,
    });

    expect(result).toBeDefined();
    expect(result.name).toBe('João');
  });

  it('should throw ValidationException for invalid data', async () => {
    const value = {
      name: '',
      email: 'invalid',
      password: '123',
      role: 'INVALID',
      color: 'red',
    };

    try {
      await pipe.transform(value, {
        type: 'body',
        metatype: TestDto,
      });
      fail('Should have thrown ValidationException');
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationException);

      const validationError = error as ValidationException;
      expect(validationError.fieldErrors.length).toBeGreaterThan(0);

      // Check that fields are identified
      const fields = validationError.fieldErrors.map((f) => f.field);
      expect(fields).toContain('name');
      expect(fields).toContain('email');
      expect(fields).toContain('password');
      expect(fields).toContain('role');
      expect(fields).toContain('color');
    }
  });

  it('should reject unknown properties (forbidNonWhitelisted)', async () => {
    const value = {
      name: 'Test',
      email: 'test@test.com',
      password: '12345678',
      role: 'ADMIN',
      color: '#FF0000',
      unknownField: 'should fail',
    };

    await expect(
      pipe.transform(value, { type: 'body', metatype: TestDto }),
    ).rejects.toThrow();
  });

  it('should strip unknown properties (whitelist)', async () => {
    // whitelist + forbidNonWhitelisted means unknown props cause error
    const value = {
      name: 'Test',
      email: 'test@test.com',
      password: '12345678',
      role: 'ADMIN',
      color: '#FF0000',
      extraField: 'extra',
    };

    await expect(
      pipe.transform(value, { type: 'body', metatype: TestDto }),
    ).rejects.toThrow();
  });
});
