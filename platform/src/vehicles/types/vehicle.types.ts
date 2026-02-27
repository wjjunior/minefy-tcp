import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { VehicleType, VehicleStatus } from '../../entities/vehicle.entity';

// Register enums for GraphQL
registerEnumType(VehicleType, {
  name: 'VehicleType',
  description: 'Tipo de veículo (truck, car, motorcycle, machine, other)',
});

registerEnumType(VehicleStatus, {
  name: 'VehicleStatus',
  description: 'Status do veículo (active, maintenance, inactive)',
});

/**
 * Device GraphQL Type (simplified)
 */
@ObjectType()
export class Device {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  imei!: string;

  @Field(() => String)
  status!: string;
}

/**
 * Telemetry GraphQL Type (simplified)
 */
@ObjectType()
export class Telemetry {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  deviceId!: number;

  @Field(() => Date)
  recordedAt!: Date;

  @Field(() => Number, { nullable: true })
  latitude?: number | null;

  @Field(() => Number, { nullable: true })
  longitude?: number | null;

  @Field(() => Number, { nullable: true })
  speed?: number | null;
}

/**
 * Operation GraphQL Type (simplified for relations)
 */
@ObjectType()
export class Operation {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  name!: string;
}

/**
 * Vehicle GraphQL Type
 */
@ObjectType()
export class Vehicle {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  operationId!: number;

  @Field(() => String)
  plate!: string;

  @Field(() => String, { nullable: true })
  model!: string | null;

  @Field(() => Number, { nullable: true })
  year!: number | null;

  @Field(() => VehicleType)
  type!: VehicleType;

  @Field(() => String, { nullable: true })
  color!: string | null;

  @Field(() => String, { nullable: true })
  chassis!: string | null;

  @Field(() => VehicleStatus)
  status!: VehicleStatus;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;

  // Field resolvers
  @Field(() => Operation, { nullable: true })
  operation?: Operation;

  @Field(() => Device, { nullable: true })
  currentDevice?: Device | null;

  @Field(() => Telemetry, { nullable: true })
  latestTelemetry?: Telemetry | null;
}