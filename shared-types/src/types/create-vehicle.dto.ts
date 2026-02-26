import { IsString, IsEnum, IsOptional, IsNumber } from 'class-validator';
import { VehicleType, VehicleStatus } from './vehicle.entity';

export class CreateVehicleDto {
  @IsNumber()
  operationId!: number;

  @IsString()
  plate!: string;

  @IsString()
  @IsOptional()
  model?: string;

  @IsNumber()
  @IsOptional()
  year?: number;

  @IsEnum(VehicleType)
  @IsOptional()
  type?: VehicleType;

  @IsString()
  @IsOptional()
  color?: string;

  @IsString()
  @IsOptional()
  chassis?: string;

  @IsNumber()
  @IsOptional()
  currentDeviceId?: number;

  @IsEnum(VehicleStatus)
  @IsOptional()
  status?: VehicleStatus;
}
