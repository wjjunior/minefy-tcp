import { InputType, Field, ID, Int } from '@nestjs/graphql';
import {
  IsString,
  IsOptional,
  IsEnum,
  IsNotEmpty,
} from 'class-validator';
import { VehicleType, VehicleStatus } from '../../entities/vehicle.entity';
import { StringFilter, NumberFilter } from '../../common/graphql/filter.types';
import { PaginationInput, SortInput } from '../../common/graphql/pagination.types';

/**
 * Filtro para query vehicles com filtros complexos
 */
@InputType()
export class VehicleFilter {
  @Field(() => StringFilter, { nullable: true })
  @IsOptional()
  plate?: StringFilter;

  @Field(() => StringFilter, { nullable: true })
  @IsOptional()
  model?: StringFilter;

  @Field(() => NumberFilter, { nullable: true })
  @IsOptional()
  year?: NumberFilter;

  @Field(() => VehicleType, { nullable: true })
  @IsEnum(VehicleType)
  @IsOptional()
  type?: VehicleType;

  @Field(() => StringFilter, { nullable: true })
  @IsOptional()
  color?: StringFilter;

  @Field(() => VehicleStatus, { nullable: true })
  @IsEnum(VehicleStatus)
  @IsOptional()
  status?: VehicleStatus;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  operationId?: number;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  currentDeviceId?: number;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  search?: string; // Busca em placa ou modelo

  @Field(() => [VehicleFilter], { nullable: true })
  @IsOptional()
  AND?: VehicleFilter[];

  @Field(() => [VehicleFilter], { nullable: true })
  @IsOptional()
  OR?: VehicleFilter[];

  @Field(() => VehicleFilter, { nullable: true })
  @IsOptional()
  NOT?: VehicleFilter;
}

/**
 * Input para listar vehicles com filtros e paginação
 */
@InputType()
export class ListVehiclesInput {
  @Field(() => VehicleFilter, { nullable: true })
  @IsOptional()
  filter?: VehicleFilter;

  @Field(() => PaginationInput, { nullable: true })
  @IsOptional()
  pagination?: PaginationInput;

  @Field(() => [SortInput], { nullable: true })
  @IsOptional()
  sort?: SortInput[];
}

/**
 * Input para criar um vehicle
 */
@InputType()
export class CreateVehicleInput {
  @Field(() => ID)
  @IsNotEmpty()
  operationId!: number;

  @Field(() => String)
  @IsString()
  plate!: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  model?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  year?: number;

  @Field(() => VehicleType, { nullable: true })
  @IsEnum(VehicleType)
  @IsOptional()
  type?: VehicleType;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  color?: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  chassis?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  currentDeviceId?: number;

  @Field(() => VehicleStatus, { nullable: true })
  @IsEnum(VehicleStatus)
  @IsOptional()
  status?: VehicleStatus;
}

/**
 * Input para atualizar um vehicle
 */
@InputType()
export class UpdateVehicleInput {
  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  plate?: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  model?: string;

  @Field(() => Int, { nullable: true })
  @IsOptional()
  year?: number;

  @Field(() => VehicleType, { nullable: true })
  @IsEnum(VehicleType)
  @IsOptional()
  type?: VehicleType;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  color?: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  chassis?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  currentDeviceId?: number;

  @Field(() => VehicleStatus, { nullable: true })
  @IsEnum(VehicleStatus)
  @IsOptional()
  status?: VehicleStatus;
}

/**
 * Input para atribuir um device a um vehicle
 */
@InputType()
export class AssignDeviceToVehicleInput {
  @Field(() => ID)
  @IsNotEmpty()
  vehicleId!: number;

  @Field(() => ID)
  @IsNotEmpty()
  deviceId!: number;
}
