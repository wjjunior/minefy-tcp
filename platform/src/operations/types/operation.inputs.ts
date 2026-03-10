import { InputType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { IsOptional } from 'class-validator';
import { OperationType, OperationStatus } from '../../entities/operation.entity';

// Register enums for GraphQL inputs
registerEnumType(OperationType, {
  name: 'OperationTypeInput',
  description: 'Tipo da operação (mineração, fábrica, distribuição, outros)',
});

registerEnumType(OperationStatus, {
  name: 'OperationStatusInput',
  description: 'Status da operação',
});

/**
 * GeoJSON Point Input Type
 * Representa um ponto geográfico [longitude, latitude]
 */
@InputType()
export class GeoJSONPointInput {
  @Field(() => String)
  type!: string;

  @Field(() => [Number])
  coordinates!: number[];
}

/**
 * GeoJSON Polygon Input Type
 * Representa um polígono geográfico
 */
@InputType()
export class GeoJSONPolygonInput {
  @Field(() => String)
  type!: string;

  @Field(() => [[[Number]]])
  coordinates!: number[][][];
}

/**
 * Settings configuration Input
 */
@InputType()
export class OperationSettingsInput {
  @Field(() => String, { nullable: true })
  notificationEmail?: string;

  @Field(() => Boolean, { nullable: true })
  autoAlertEnabled?: boolean;

  @Field(() => Number, { nullable: true })
  geofenceCheckInterval?: number;
}

/**
 * Input for creating an operation
 */
@InputType()
export class CreateOperationInput {
  @Field(() => String)
  name!: string;

  @Field(() => OperationType)
  type!: OperationType;

  @Field(() => String, { nullable: true })
  address?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  contractId?: number;

  @Field(() => GeoJSONPointInput, { nullable: true })
  centerPoint?: GeoJSONPointInput;

  @Field(() => GeoJSONPolygonInput, { nullable: true })
  area?: GeoJSONPolygonInput;

  @Field(() => String)
  timezone!: string;

  @Field(() => OperationStatus, { defaultValue: OperationStatus.ACTIVE })
  status!: OperationStatus;

  @Field(() => OperationSettingsInput, { nullable: true })
  settings?: OperationSettingsInput;
}

/**
 * Input for updating an operation
 */
@InputType()
export class UpdateOperationInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => OperationType, { nullable: true })
  type?: OperationType;

  @Field(() => String, { nullable: true })
  address?: string;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  contractId?: number;

  @Field(() => GeoJSONPointInput, { nullable: true })
  centerPoint?: GeoJSONPointInput;

  @Field(() => GeoJSONPolygonInput, { nullable: true })
  area?: GeoJSONPolygonInput;

  @Field(() => String, { nullable: true })
  timezone?: string;

  @Field(() => OperationStatus, { nullable: true })
  status?: OperationStatus;

  @Field(() => OperationSettingsInput, { nullable: true })
  settings?: OperationSettingsInput;
}