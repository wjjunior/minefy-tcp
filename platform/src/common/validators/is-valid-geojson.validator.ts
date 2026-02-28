import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

/**
 * Tipos GeoJSON suportados para validação
 */
const GEOJSON_TYPES = ['Point', 'MultiPoint', 'LineString', 'MultiLineString', 'Polygon', 'MultiPolygon'] as const;

/**
 * Valida objetos GeoJSON Geometry conforme RFC 7946.
 * Verifica:
 * - Presença de 'type' e 'coordinates'
 * - Tipo válido (Point, Polygon, etc.)
 * - Formato de coordenadas correto para cada tipo
 * - Coordenadas dentro de limites válidos (lng: -180..180, lat: -90..90)
 */
@ValidatorConstraint({ name: 'isValidGeoJson', async: false })
export class IsValidGeoJsonConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (!value || typeof value !== 'object') return false;

    const geojson = value as Record<string, unknown>;

    if (typeof geojson.type !== 'string') return false;
    if (!GEOJSON_TYPES.includes(geojson.type as typeof GEOJSON_TYPES[number])) return false;
    if (!geojson.coordinates) return false;

    return this.validateCoordinates(geojson.type, geojson.coordinates);
  }

  defaultMessage(): string {
    return 'Formato GeoJSON inválido';
  }

  private validateCoordinates(type: string, coordinates: unknown): boolean {
    switch (type) {
      case 'Point':
        return this.isValidPosition(coordinates);
      case 'MultiPoint':
      case 'LineString':
        return this.isArrayOfPositions(coordinates);
      case 'MultiLineString':
      case 'Polygon':
        return this.isArrayOfArrayOfPositions(coordinates);
      case 'MultiPolygon':
        return this.isArrayOfPolygons(coordinates);
      default:
        return false;
    }
  }

  /**
   * Valida uma posição [longitude, latitude, altitude?]
   */
  private isValidPosition(coords: unknown): boolean {
    if (!Array.isArray(coords)) return false;
    if (coords.length < 2 || coords.length > 3) return false;

    const [lng, lat] = coords;
    if (typeof lng !== 'number' || typeof lat !== 'number') return false;
    if (lng < -180 || lng > 180) return false;
    if (lat < -90 || lat > 90) return false;

    if (coords.length === 3 && typeof coords[2] !== 'number') return false;

    return true;
  }

  private isArrayOfPositions(coords: unknown): boolean {
    if (!Array.isArray(coords)) return false;
    if (coords.length === 0) return false;
    return coords.every((pos) => this.isValidPosition(pos));
  }

  private isArrayOfArrayOfPositions(coords: unknown): boolean {
    if (!Array.isArray(coords)) return false;
    if (coords.length === 0) return false;
    return coords.every((ring) => this.isArrayOfPositions(ring));
  }

  private isArrayOfPolygons(coords: unknown): boolean {
    if (!Array.isArray(coords)) return false;
    if (coords.length === 0) return false;
    return coords.every((polygon) => this.isArrayOfArrayOfPositions(polygon));
  }
}

/**
 * Decorator para validar objetos GeoJSON Geometry.
 * Valida tipo, formato de coordenadas e limites.
 *
 * @example
 * ```ts
 * @IsValidGeoJSON()
 * geometry: { type: 'Point'; coordinates: [number, number] };
 * ```
 */
export function IsValidGeoJSON(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsValidGeoJsonConstraint,
    });
  };
}
