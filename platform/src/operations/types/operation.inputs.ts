import { InputType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { OperationType, OperationStatus } from '../../entities/operation.entity';

// Register enums for GraphQL inputs
registerEnumType(OperationType, {
  name: 'OperationTypeInput',
  description: 'Tipo de operação (mineração, fábrica, distribuição, outros)',
});

registerEnumType(OperationStatus, {
  name: 'OperationStatusInput',
  description: 'Status da operação (ativa ou inativa)',
});

/**
 * GeoJSON Point Input Type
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
 */
@InputType()
export class GeoJSONPolygonInput {
  @Field(() => String)
  type!: string;

  @Field(() => [[[Number]]])
  coordinates!: number[][][];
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
  contractId?: number;

  @Field(() => String)
  timezone!: string;

  @Field(() => OperationStatus, { defaultValue: OperationStatus.ACTIVE })
  status!: OperationStatus;

  @Field(() => GeoJSONPointInput, { nullable: true })
  centerPoint?: GeoJSONPointInput;

  @Field(() => GeoJSONPolygonInput, { nullable: true })
  area?: GeoJSONPolygonInput;

  @Field(() => String, { nullable: true })
  settings?: string; // JSON string for settings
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
  contractId?: number;

  @Field(() => String, { nullable: true })
  timezone?: string;

  @Field(() => OperationStatus, { nullable: true })
  status?: OperationStatus;

  @Field(() => GeoJSONPointInput, { nullable: true })
  centerPoint?: GeoJSONPointInput;

  @Field(() => GeoJSONPolygonInput, { nullable: true })
  area?: GeoJSONPolygonInput;

  @Field(() => String, { nullable: true })
  settings?: string; // JSON string for settings
}
