import {
  IsString,
  IsInt,
  IsOptional,
  IsEnum,
  IsObject,
  MinLength,
  MaxLength,
  Matches,
  ArrayMinSize,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  GeofenceType,
  GeofenceTriggerOn,
  GeofenceStatus,
} from '../../entities/geofence.entity';

/**
 * GeoJSON Geometry validation
 */
export class GeoJSONGeometryDto {
  @IsString()
  @MinLength(1)
  type!: string;

  @IsObject()
  coordinates!: number[] | number[][] | number[][][];
}

/**
 * Active hours configuration
 */
export class ActiveHoursDto {
  @IsOptional()
  @IsString({ each: true })
  days?: string[];

  @IsOptional()
  @IsString()
  startTime?: string;

  @IsOptional()
  @IsString()
  endTime?: string;
}

/**
 * DTO for creating a geofence with validation
 */
export class CreateGeofenceDto {
  @IsInt()
  operationId!: number;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @IsEnum(GeofenceType)
  type!: GeofenceType;

  @IsObject()
  @ValidateNested()
  @Type(() => GeoJSONGeometryDto)
  geometry!: GeoJSONGeometryDto;

  @IsString()
  @MaxLength(7)
  @Matches(/^#[0-9A-Fa-f]{6}$/, {
    message: 'Color must be a valid hex color (e.g., #FF0000)',
  })
  color!: string;

  @IsEnum(GeofenceTriggerOn)
  triggerOn!: GeofenceTriggerOn;

  @IsOptional()
  @IsObject()
  activeHours?: Record<string, unknown>;

  @IsOptional()
  @IsInt({ each: true })
  vehicleIds?: number[];

  @IsEnum(GeofenceStatus)
  status!: GeofenceStatus;
}
