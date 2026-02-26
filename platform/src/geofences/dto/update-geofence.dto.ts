import {
  IsString,
  IsInt,
  IsOptional,
  IsEnum,
  IsObject,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import {
  GeofenceType,
  GeofenceTriggerOn,
  GeofenceStatus,
} from '../../entities/geofence.entity';

/**
 * DTO for updating a geofence with validation
 */
export class UpdateGeofenceDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsEnum(GeofenceType)
  type?: GeofenceType;

  @IsOptional()
  @IsObject()
  geometry?: unknown;

  @IsOptional()
  @IsString()
  @MaxLength(7)
  @Matches(/^#[0-9A-Fa-f]{6}$/, {
    message: 'Color must be a valid hex color (e.g., #FF0000)',
  })
  color?: string;

  @IsOptional()
  @IsEnum(GeofenceTriggerOn)
  triggerOn?: GeofenceTriggerOn;

  @IsOptional()
  @IsObject()
  activeHours?: Record<string, unknown>;

  @IsOptional()
  @IsInt({ each: true })
  vehicleIds?: number[];

  @IsOptional()
  @IsEnum(GeofenceStatus)
  status?: GeofenceStatus;
}
