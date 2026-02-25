import {
  IsString,
  IsEnum,
  IsOptional,
  IsInt,
  IsJSON,
  MinLength,
  MaxLength,
} from 'class-validator';
import { OperationType, OperationStatus } from '../../entities/operation.entity';

export class CreateOperationDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @IsEnum(OperationType)
  type!: OperationType;

  @IsString()
  @IsOptional()
  @MaxLength(500)
  address?: string;

  @IsInt()
  @IsOptional()
  contractId?: number;

  @IsString()
  @MaxLength(50)
  timezone!: string;

  @IsEnum(OperationStatus)
  @IsOptional()
  status?: OperationStatus;

  @IsOptional()
  settings?: Record<string, unknown>;

  // GeoJSON Point for center_point
  @IsOptional()
  centerPoint?: {
    type: 'Point';
    coordinates: [number, number]; // [longitude, latitude]
  };

  // GeoJSON Polygon for area
  @IsOptional()
  area?: {
    type: 'Polygon';
    coordinates: number[][][]; // Polygon coordinates
  };
}
