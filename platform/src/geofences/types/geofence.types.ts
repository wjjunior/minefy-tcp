import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { GeofenceType, GeofenceTriggerOn, GeofenceStatus } from '../../entities/geofence.entity';

// Register enums for GraphQL
registerEnumType(GeofenceType, {
  name: 'GeofenceType',
  description: 'Tipo de geocerca (polígono ou círculo)',
});

registerEnumType(GeofenceTriggerOn, {
  name: 'GeofenceTriggerOn',
  description: 'Quando disparar o alerta da geocerca',
});

registerEnumType(GeofenceStatus, {
  name: 'GeofenceStatus',
  description: 'Status da geocerca',
});

/**
 * GeoJSON Geometry scalar type
 * Representa geometria GeoJSON (Point, Polygon, etc.)
 */
@ObjectType()
export class GeoJSONGeometry {
  @Field(() => String)
  type!: string;

  @Field(() => [[[Number]]], { nullable: true })
  coordinates?: number[][][] | number[][] | number[];
}

/**
 * Active hours configuration for geofence
 */
@ObjectType()
export class ActiveHours {
  @Field(() => [String], { nullable: true })
  days?: string[];

  @Field(() => String, { nullable: true })
  startTime?: string;

  @Field(() => String, { nullable: true })
  endTime?: string;
}

/**
 * Geofence GraphQL Type
 */
@ObjectType()
export class Geofence {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  operationId!: number;

  @Field(() => String)
  name!: string;

  @Field(() => GeofenceType)
  type!: GeofenceType;

  @Field(() => GeoJSONGeometry)
  geometry!: GeoJSONGeometry;

  @Field(() => String)
  color!: string;

  @Field(() => GeofenceTriggerOn)
  triggerOn!: GeofenceTriggerOn;

  @Field(() => ActiveHours, { nullable: true })
  activeHours?: ActiveHours | null;

  @Field(() => [ID], { nullable: true })
  vehicleIds?: number[] | null;

  @Field(() => GeofenceStatus)
  status!: GeofenceStatus;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;
}

/**
 * Operation GraphQL Type (simplified for relations)
 */
@ObjectType('GeofenceOperation')
export class Operation {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  tenantId!: number;

  @Field(() => String)
  name!: string;
}
