import { InputType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional } from 'class-validator';
import { GeofenceType, GeofenceTriggerOn, GeofenceStatus } from '../../entities/geofence.entity';

// Register enums for GraphQL inputs
registerEnumType(GeofenceType, {
  name: 'GeofenceTypeInput',
  description: 'Tipo de geocerca (polígono ou círculo)',
});

registerEnumType(GeofenceTriggerOn, {
  name: 'GeofenceTriggerOnInput',
  description: 'Quando disparar o alerta da geocerca',
});

registerEnumType(GeofenceStatus, {
  name: 'GeofenceStatusInput',
  description: 'Status da geocerca',
});

/**
 * GeoJSON Geometry Input Type
 */
@InputType()
export class GeoJSONGeometryInput {
  @Field(() => String)
  type!: string;

  @Field(() => [[[Number]]], { nullable: true })
  coordinates?: number[][][] | number[][] | number[];
}

/**
 * Active hours configuration Input
 */
@InputType()
export class ActiveHoursInput {
  @Field(() => [String], { nullable: true })
  days?: string[];

  @Field(() => String, { nullable: true })
  startTime?: string;

  @Field(() => String, { nullable: true })
  endTime?: string;
}

/**
 * Input for creating a geofence
 */
@InputType()
export class CreateGeofenceInput {
  @Field(() => ID)
  @IsNotEmpty()
  operationId!: number;

  @Field(() => String)
  name!: string;

  @Field(() => GeofenceType)
  type!: GeofenceType;

  @Field(() => GeoJSONGeometryInput)
  geometry!: GeoJSONGeometryInput;

  @Field(() => String, { defaultValue: '#FF0000' })
  color!: string;

  @Field(() => GeofenceTriggerOn, { defaultValue: GeofenceTriggerOn.BOTH })
  triggerOn!: GeofenceTriggerOn;

  @Field(() => ActiveHoursInput, { nullable: true })
  activeHours?: ActiveHoursInput;

  @Field(() => [ID], { nullable: true })
  @IsOptional()
  vehicleIds?: number[];

  @Field(() => GeofenceStatus, { defaultValue: GeofenceStatus.ACTIVE })
  status!: GeofenceStatus;
}

/**
 * Input for updating a geofence
 */
@InputType()
export class UpdateGeofenceInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => GeofenceType, { nullable: true })
  type?: GeofenceType;

  @Field(() => GeoJSONGeometryInput, { nullable: true })
  geometry?: GeoJSONGeometryInput;

  @Field(() => String, { nullable: true })
  color?: string;

  @Field(() => GeofenceTriggerOn, { nullable: true })
  triggerOn?: GeofenceTriggerOn;

  @Field(() => ActiveHoursInput, { nullable: true })
  activeHours?: ActiveHoursInput;

  @Field(() => [ID], { nullable: true })
  @IsOptional()
  vehicleIds?: number[];

  @Field(() => GeofenceStatus, { nullable: true })
  status?: GeofenceStatus;
}
