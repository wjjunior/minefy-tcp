import { InputType, Field, ID, Int } from '@nestjs/graphql';
import {
  IsString,
  IsInt,
  IsOptional,
  IsEnum,
  MinLength,
  MaxLength,
} from 'class-validator';
import { VehicleType, VehicleStatus } from '../../entities/vehicle.entity';

/**
 * Input para criação de veículo
 */
@InputType()
export class CreateVehicleInput {
  @Field(() => Int)
  operationId!: number;

  @Field(() => String)
  @IsString()
  @MinLength(1)
  @MaxLength(10)
  plate!: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  model?: string;

  @Field(() => Int, { nullable: true })
  @IsInt()
  @IsOptional()
  year?: number;

  @Field(() => VehicleType, { nullable: true })
  @IsEnum(VehicleType)
  @IsOptional()
  type?: VehicleType;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(30)
  color?: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(17)
  chassis?: string;

  @Field(() => Int, { nullable: true })
  @IsInt()
  @IsOptional()
  currentDeviceId?: number;

  @Field(() => VehicleStatus, { nullable: true })
  @IsEnum(VehicleStatus)
  @IsOptional()
  status?: VehicleStatus;
}

/**
 * Input para atualização de veículo
 */
@InputType()
export class UpdateVehicleInput {
  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MinLength(1)
  @MaxLength(10)
  plate?: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  model?: string;

  @Field(() => Int, { nullable: true })
  @IsInt()
  @IsOptional()
  year?: number;

  @Field(() => VehicleType, { nullable: true })
  @IsEnum(VehicleType)
  @IsOptional()
  type?: VehicleType;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(30)
  color?: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(17)
  chassis?: string;

  @Field(() => Int, { nullable: true })
  @IsInt()
  @IsOptional()
  currentDeviceId?: number;

  @Field(() => VehicleStatus, { nullable: true })
  @IsEnum(VehicleStatus)
  @IsOptional()
  status?: VehicleStatus;
}

/**
 * Filtro para query vehicles
 */
@InputType()
export class VehicleFilter {
  @Field(() => VehicleStatus, { nullable: true })
  @IsEnum(VehicleStatus)
  @IsOptional()
  status?: VehicleStatus;

  @Field(() => VehicleType, { nullable: true })
  @IsEnum(VehicleType)
  @IsOptional()
  type?: VehicleType;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  search?: string; // placa ou modelo
}

/**
 * Input para atribuir dispositivo a veículo
 */
@InputType()
export class AssignDeviceToVehicleInput {
  @Field(() => ID)
  vehicleId!: number;

  @Field(() => ID)
  deviceId!: number;
}