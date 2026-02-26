import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { OperationType, OperationStatus } from '../../entities/operation.entity';

// Register enums for GraphQL
registerEnumType(OperationType, {
  name: 'OperationType',
  description: 'Tipo de operação (mineração, fábrica, distribuição, outros)',
});

registerEnumType(OperationStatus, {
  name: 'OperationStatus',
  description: 'Status da operação (ativa ou inativa)',
});

/**
 * GeoJSON Point scalar type
 * Representa um ponto geográfico (longitude, latitude)
 */
@ObjectType()
export class GeoJSONPoint {
  @Field(() => String)
  type!: string;

  @Field(() => [Number])
  coordinates!: number[];
}

/**
 * GeoJSON Polygon scalar type
 * Representa um polígono geográfico
 */
@ObjectType()
export class GeoJSONPolygon {
  @Field(() => String)
  type!: string;

  @Field(() => [[[Number]]])
  coordinates!: number[][][];
}

/**
 * Vehicle GraphQL Type (simplified for relations)
 */
@ObjectType()
export class Vehicle {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  plate!: string;

  @Field(() => String, { nullable: true })
  model?: string | null;

  @Field(() => String, { nullable: true })
  type?: string | null;

  @Field(() => String)
  status!: string;
}

/**
 * Geofence GraphQL Type (simplified for relations)
 */
@ObjectType()
export class Geofence {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  type!: string;

  @Field(() => String)
  status!: string;
}

/**
 * AlertRule GraphQL Type (simplified for relations)
 */
@ObjectType()
export class AlertRule {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  type!: string;

  @Field(() => String)
  status!: string;
}

/**
 * Operation GraphQL Type
 */
@ObjectType()
export class Operation {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  tenantId!: number;

  @Field(() => ID, { nullable: true })
  contractId?: number | null;

  @Field(() => String)
  name!: string;

  @Field(() => OperationType)
  type!: OperationType;

  @Field(() => String, { nullable: true })
  address?: string | null;

  @Field(() => GeoJSONPoint, { nullable: true })
  centerPoint?: GeoJSONPoint | null;

  @Field(() => GeoJSONPolygon, { nullable: true })
  area?: GeoJSONPolygon | null;

  @Field(() => String)
  timezone!: string;

  @Field(() => OperationStatus)
  status!: OperationStatus;

  @Field(() => Date, { nullable: true })
  settings?: Record<string, unknown> | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;

  @Field(() => Date, { nullable: true })
  deletedAt?: Date | null;

  // Field resolvers
  @Field(() => [Vehicle], { nullable: true })
  vehicles?: Vehicle[];

  @Field(() => [Geofence], { nullable: true })
  geofences?: Geofence[];

  @Field(() => [AlertRule], { nullable: true })
  alertRules?: AlertRule[];
}
