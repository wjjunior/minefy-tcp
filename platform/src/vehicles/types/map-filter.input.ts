import { InputType, Field, ID, Float } from '@nestjs/graphql';
import { IsOptional, IsEnum, IsNumber, IsArray, ValidateNested } from 'class-validator';
import { VehicleType, VehicleStatus } from '../../entities/vehicle.entity';
import { Type } from 'class-transformer';

/**
 * Bounding Box Input for map filtering
 * Defines the visible area of the map
 */
@InputType()
export class BoundingBoxInput {
  @Field(() => Float)
  @IsNumber()
  minLat!: number;

  @Field(() => Float)
  @IsNumber()
  minLng!: number;

  @Field(() => Float)
  @IsNumber()
  maxLat!: number;

  @Field(() => Float)
  @IsNumber()
  maxLng!: number;
}

/**
 * Filter input for vehicles on map
 * Combines spatial and attribute filters
 */
@InputType()
export class MapFilterInput {
  @Field(() => BoundingBoxInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => BoundingBoxInput)
  boundingBox?: BoundingBoxInput;

  @Field(() => [ID], { nullable: true })
  @IsOptional()
  @IsArray()
  operationIds?: number[];

  @Field(() => [VehicleStatus], { nullable: true })
  @IsOptional()
  @IsEnum(VehicleStatus, { each: true })
  statuses?: VehicleStatus[];

  @Field(() => [VehicleType], { nullable: true })
  @IsOptional()
  @IsEnum(VehicleType, { each: true })
  types?: VehicleType[];

  @Field(() => ID, { nullable: true })
  @IsOptional()
  vehicleId?: number;
}

/**
 * Input for vehicle position query/subscription
 */
@InputType()
export class VehiclePositionInput {
  @Field(() => ID, { nullable: true })
  @IsOptional()
  vehicleId?: number;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  operationId?: number;
}
