import { ObjectType, Field, ID, Float } from '@nestjs/graphql';

/**
 * Position GraphQL Type (GeoJSON Point)
 */
@ObjectType()
export class Position {
  @Field(() => String, { nullable: true })
  type?: string;

  @Field(() => [Float], { nullable: true })
  coordinates?: number[];
}

/**
 * Device GraphQL Type (simplified for telemetry relations)
 */
@ObjectType('TelemetryDevice')
export class Device {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  imei!: string;

  @Field(() => ID, { nullable: true })
  tenantId?: number | null;

  @Field(() => Boolean)
  isActive!: boolean;
}

/**
 * Telemetry GraphQL Type (complete)
 */
@ObjectType()
export class Telemetry {
  @Field(() => ID)
  id!: string;

  @Field(() => ID)
  deviceId!: number;

  @Field(() => Date)
  recordedAt!: Date;

  @Field(() => Date, { nullable: true })
  receivedAt?: Date | null;

  @Field(() => Position, { nullable: true })
  position?: Position | null;

  @Field(() => Float, { nullable: true })
  latitude?: number | null;

  @Field(() => Float, { nullable: true })
  longitude?: number | null;

  @Field(() => Number, { nullable: true })
  satellites?: number | null;

  @Field(() => Boolean, { nullable: true })
  gpsValid?: boolean | null;

  @Field(() => Float, { nullable: true })
  speed?: number | null;

  @Field(() => Float, { nullable: true })
  direction?: number | null;

  @Field(() => Float, { nullable: true })
  elevation?: number | null;

  @Field(() => Float, { nullable: true })
  hdop?: number | null;

  @Field(() => Float, { nullable: true })
  fuelLevel?: number | null;

  @Field(() => Float, { nullable: true })
  coolantTemp?: number | null;

  @Field(() => Number, { nullable: true })
  engineRpm?: number | null;

  @Field(() => Float, { nullable: true })
  fuelUsed?: number | null;

  @Field(() => Float, { nullable: true })
  mileage?: number | null;

  @Field(() => Float, { nullable: true })
  ecoAccel?: number | null;

  @Field(() => Float, { nullable: true })
  ecoBrake?: number | null;

  @Field(() => Float, { nullable: true })
  ecoCornering?: number | null;

  @Field(() => Device, { nullable: true })
  device?: Device | null;
}

/**
 * RoutePoint GraphQL Type
 * Used for route replay with simplified data
 */
@ObjectType()
export class RoutePoint {
  @Field(() => Position)
  position!: Position;

  @Field(() => Float, { nullable: true })
  speed?: number | null;

  @Field(() => Float, { nullable: true })
  direction?: number | null;

  @Field(() => Date)
  recordedAt!: Date;
}
