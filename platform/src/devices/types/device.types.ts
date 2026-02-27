import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { DeviceRegistrationStatus } from '../../entities/device.entity';

// Register enums for GraphQL
registerEnumType(DeviceRegistrationStatus, {
  name: 'DeviceRegistrationStatus',
  description: 'Status de registro do dispositivo (pending, active, suspended, decommissioned)',
});

/**
 * Vehicle GraphQL Type (simplified for relations)
 * Defined before Device to avoid circular dependency issues
 */
@ObjectType()
export class Vehicle {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  plate!: string;

  @Field(() => String, { nullable: true })
  model!: string | null;
}

/**
 * Telemetry GraphQL Type (simplified for relations)
 * Defined before Device to avoid circular dependency issues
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
}

/**
 * Tenant GraphQL Type (simplified for relations)
 * Defined before Device to avoid circular dependency issues
 */
@ObjectType()
export class Tenant {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  name!: string;
}

/**
 * Device GraphQL Type
 */
@ObjectType()
export class Device {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  imei!: string;

  @Field(() => Number, { nullable: true })
  tenantId!: number | null;

  @Field(() => Number, { nullable: true })
  hwVersion!: number | null;

  @Field(() => Number, { nullable: true })
  fwVersion!: number | null;

  @Field(() => Number, { nullable: true })
  deviceId!: number | null;

  @Field(() => DeviceRegistrationStatus)
  registrationStatus!: DeviceRegistrationStatus;

  @Field(() => Date)
  firstSeen!: Date;

  @Field(() => Date)
  lastSeen!: Date;

  @Field(() => Boolean)
  isActive!: boolean;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;

  // Field resolvers will be implemented in the resolver
  @Field(() => Vehicle, { nullable: true })
  vehicle?: Vehicle;

  @Field(() => Telemetry, { nullable: true })
  latestTelemetry?: Telemetry;

  @Field(() => Tenant, { nullable: true })
  tenant?: Tenant;
}
