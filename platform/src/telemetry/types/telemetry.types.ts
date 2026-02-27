import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';

/**
 * Telemetry GraphQL Type
 */
@ObjectType()
export class Telemetry {
  @Field(() => ID)
  id!: string;

  @Field(() => Number)
  deviceId!: number;

  @Field(() => Date)
  recordedAt!: Date;

  @Field(() => Date, { nullable: true })
  receivedAt!: Date | null;

  @Field(() => Number, { nullable: true })
  latitude!: number | null;

  @Field(() => Number, { nullable: true })
  longitude!: number | null;

  @Field(() => Number, { nullable: true })
  satellites!: number | null;

  @Field(() => Boolean, { nullable: true })
  gpsValid!: boolean | null;

  @Field(() => Number, { nullable: true })
  speed!: number | null;

  @Field(() => Number, { nullable: true })
  direction!: number | null;

  @Field(() => Number, { nullable: true })
  elevation!: number | null;

  @Field(() => Number, { nullable: true })
  hdop!: number | null;

  @Field(() => Number, { nullable: true })
  fuelLevel!: number | null;

  @Field(() => Number, { nullable: true })
  coolantTemp!: number | null;

  @Field(() => Number, { nullable: true })
  engineRpm!: number | null;

  @Field(() => Number, { nullable: true })
  fuelUsed!: number | null;

  @Field(() => Number, { nullable: true })
  mileage!: number | null;

  @Field(() => Number, { nullable: true })
  ecoAccel!: number | null;

  @Field(() => Number, { nullable: true })
  ecoBrake!: number | null;

  @Field(() => Number, { nullable: true })
  ecoCornering!: number | null;

  @Field(() => String, { nullable: true })
  extendedData!: string | null;

  // Field resolvers will be implemented in the resolver
  @Field(() => Device, { nullable: true })
  device?: Device;
}

/**
 * Device GraphQL Type (simplified for relations)
 */
@ObjectType()
export class Device {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  imei!: string;

  @Field(() => Boolean)
  isActive!: boolean;
}

/**
 * Paginated telemetry response
 */
@ObjectType()
export class TelemetryPaginated {
  @Field(() => [Telemetry])
  items!: Telemetry[];

  @Field(() => Number)
  total!: number;

  @Field(() => Number)
  page!: number;

  @Field(() => Number)
  limit!: number;

  @Field(() => Boolean)
  hasNext!: boolean;

  @Field(() => Boolean)
  hasPrev!: boolean;
}