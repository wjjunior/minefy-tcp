import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { OperationType, OperationStatus } from '../../entities/operation.entity';
import { Vehicle } from '../../entities/vehicle.entity';
import { Geofence } from '../../entities/geofence.entity';
import { AlertRule } from '../../entities/alert-rule.entity';

// Register enums for GraphQL
registerEnumType(OperationType, {
  name: 'OperationType',
  description: 'Tipo da operação (mineração, fábrica, distribuição, outros)',
});

registerEnumType(OperationStatus, {
  name: 'OperationStatus',
  description: 'Status da operação',
});

/**
 * GeoJSON Point scalar type
 * Representa um ponto geográfico [longitude, latitude]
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
 * Settings configuration for operation
 */
@ObjectType()
export class OperationSettings {
  @Field(() => String, { nullable: true })
  notificationEmail?: string;

  @Field(() => Boolean, { nullable: true })
  autoAlertEnabled?: boolean;

  @Field(() => Number, { nullable: true })
  geofenceCheckInterval?: number;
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

  @Field(() => OperationSettings, { nullable: true })
  settings?: OperationSettings | null;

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

/**
 * Simplified Operation type for relations
 */
@ObjectType()
export class OperationSummary {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  name!: string;

  @Field(() => OperationStatus)
  status!: OperationStatus;
}