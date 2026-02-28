import { validate } from 'class-validator';
import { IsCNPJ } from '../is-cnpj.validator';
import { IsValidGeoJSON } from '../is-valid-geojson.validator';
import { IsValidTimezone } from '../is-valid-timezone.validator';

// --- Helper DTOs for testing ---

class CnpjDto {
  @IsCNPJ()
  cnpj!: string;
}

class GeoJsonDto {
  @IsValidGeoJSON()
  geometry!: Record<string, unknown>;
}

class TimezoneDto {
  @IsValidTimezone()
  timezone!: string;
}

describe('Custom Validators', () => {
  describe('IsCNPJ', () => {
    it('should accept valid CNPJ without formatting', async () => {
      const dto = new CnpjDto();
      dto.cnpj = '11222333000181';

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept valid CNPJ with formatting', async () => {
      const dto = new CnpjDto();
      dto.cnpj = '11.222.333/0001-81';

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should reject CNPJ with wrong length', async () => {
      const dto = new CnpjDto();
      dto.cnpj = '1122233300018';

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
      expect(errors[0]!.constraints).toHaveProperty('isCnpj');
    });

    it('should reject CNPJ with repeated digits', async () => {
      const dto = new CnpjDto();
      dto.cnpj = '11111111111111';

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });

    it('should reject CNPJ with invalid check digits', async () => {
      const dto = new CnpjDto();
      dto.cnpj = '11222333000199';

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });

    it('should reject non-string value', async () => {
      const dto = new CnpjDto();
      (dto as any).cnpj = 12345;

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });

    it('should have pt-BR error message', async () => {
      const dto = new CnpjDto();
      dto.cnpj = 'invalid';

      const errors = await validate(dto);
      expect(errors[0]!.constraints!.isCnpj).toBe('CNPJ inválido');
    });
  });

  describe('IsValidGeoJSON', () => {
    it('should accept valid Point', async () => {
      const dto = new GeoJsonDto();
      dto.geometry = {
        type: 'Point',
        coordinates: [-43.1729, -22.9068],
      };

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept valid Point with altitude', async () => {
      const dto = new GeoJsonDto();
      dto.geometry = {
        type: 'Point',
        coordinates: [-43.1729, -22.9068, 100],
      };

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept valid Polygon', async () => {
      const dto = new GeoJsonDto();
      dto.geometry = {
        type: 'Polygon',
        coordinates: [
          [
            [-43.1, -22.9],
            [-43.2, -22.9],
            [-43.2, -23.0],
            [-43.1, -23.0],
            [-43.1, -22.9],
          ],
        ],
      };

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept valid LineString', async () => {
      const dto = new GeoJsonDto();
      dto.geometry = {
        type: 'LineString',
        coordinates: [
          [-43.1, -22.9],
          [-43.2, -22.9],
        ],
      };

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept valid MultiPoint', async () => {
      const dto = new GeoJsonDto();
      dto.geometry = {
        type: 'MultiPoint',
        coordinates: [
          [-43.1, -22.9],
          [-43.2, -23.0],
        ],
      };

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept valid MultiPolygon', async () => {
      const dto = new GeoJsonDto();
      dto.geometry = {
        type: 'MultiPolygon',
        coordinates: [
          [
            [
              [-43.1, -22.9],
              [-43.2, -22.9],
              [-43.2, -23.0],
              [-43.1, -22.9],
            ],
          ],
        ],
      };

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should reject invalid type', async () => {
      const dto = new GeoJsonDto();
      dto.geometry = {
        type: 'InvalidType',
        coordinates: [0, 0],
      };

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });

    it('should reject missing coordinates', async () => {
      const dto = new GeoJsonDto();
      dto.geometry = { type: 'Point' };

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });

    it('should reject coordinates out of bounds (longitude)', async () => {
      const dto = new GeoJsonDto();
      dto.geometry = {
        type: 'Point',
        coordinates: [181, 0],
      };

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });

    it('should reject coordinates out of bounds (latitude)', async () => {
      const dto = new GeoJsonDto();
      dto.geometry = {
        type: 'Point',
        coordinates: [0, -91],
      };

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });

    it('should reject null value', async () => {
      const dto = new GeoJsonDto();
      (dto as any).geometry = null;

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });

    it('should reject non-object value', async () => {
      const dto = new GeoJsonDto();
      (dto as any).geometry = 'not-geojson';

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });

    it('should have pt-BR error message', async () => {
      const dto = new GeoJsonDto();
      (dto as any).geometry = {};

      const errors = await validate(dto);
      expect(errors[0]!.constraints!.isValidGeoJson).toBe('Formato GeoJSON inválido');
    });

    it('should reject empty coordinates array for LineString', async () => {
      const dto = new GeoJsonDto();
      dto.geometry = {
        type: 'LineString',
        coordinates: [],
      };

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });

    it('should reject Point with only one coordinate', async () => {
      const dto = new GeoJsonDto();
      dto.geometry = {
        type: 'Point',
        coordinates: [0],
      };

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });
  });

  describe('IsValidTimezone', () => {
    it('should accept valid Brazilian timezone', async () => {
      const dto = new TimezoneDto();
      dto.timezone = 'America/Sao_Paulo';

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept UTC', async () => {
      const dto = new TimezoneDto();
      dto.timezone = 'UTC';

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept America/Manaus', async () => {
      const dto = new TimezoneDto();
      dto.timezone = 'America/Manaus';

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should accept Europe/London', async () => {
      const dto = new TimezoneDto();
      dto.timezone = 'Europe/London';

      const errors = await validate(dto);
      expect(errors).toHaveLength(0);
    });

    it('should reject invalid timezone', async () => {
      const dto = new TimezoneDto();
      dto.timezone = 'Invalid/Timezone';

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });

    it('should reject empty string', async () => {
      const dto = new TimezoneDto();
      dto.timezone = '';

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });

    it('should reject non-string value', async () => {
      const dto = new TimezoneDto();
      (dto as any).timezone = 123;

      const errors = await validate(dto);
      expect(errors).toHaveLength(1);
    });

    it('should have pt-BR error message', async () => {
      const dto = new TimezoneDto();
      dto.timezone = 'Invalid/Zone';

      const errors = await validate(dto);
      expect(errors[0]!.constraints!.isValidTimezone).toBe(
        'Timezone inválido. Use o formato IANA (ex: America/Sao_Paulo)',
      );
    });
  });
});
