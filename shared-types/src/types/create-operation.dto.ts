import { IsString, IsEnum, IsOptional, IsNumber, IsObject } from 'class-validator';
import { OperationType, OperationStatus } from './operation.entity';

export class CreateOperationDto {
  @IsString()
  name!: string;

  @IsEnum(OperationType)
  type!: OperationType;

  @IsString()
  @IsOptional()
  address?: string;

  @IsNumber()
  @IsOptional()
  contractId?: number;

  @IsString()
  timezone!: string;

  @IsEnum(OperationStatus)
  @IsOptional()
  status?: OperationStatus;

  @IsObject()
  @IsOptional()
  settings?: Record<string, unknown>;

  @IsObject()
  @IsOptional()
  centerPoint?: {
    type: 'Point';
    coordinates: [number, number];
  };

  @IsObject()
  @IsOptional()
  area?: {
    type: 'Polygon';
    coordinates: number[][][];
  };
}
