import { IsString, IsInt, IsOptional, IsEnum, MinLength, MaxLength } from 'class-validator';
import { VehicleType, VehicleStatus } from '../../entities/vehicle.entity';

export class CreateVehicleDto {
  @IsInt()
  operationId!: number;

  @IsString()
  @MinLength(1)
  @MaxLength(10)
  plate!: string;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  model?: string;

  @IsInt()
  @IsOptional()
  year?: number;

  @IsEnum(VehicleType)
  @IsOptional()
  type?: VehicleType;

  @IsString()
  @IsOptional()
  @MaxLength(30)
  color?: string;

  @IsString()
  @IsOptional()
  @MaxLength(17)
  chassis?: string;

  @IsInt()
  @IsOptional()
  currentDeviceId?: number;

  @IsEnum(VehicleStatus)
  @IsOptional()
  status?: VehicleStatus;
}
