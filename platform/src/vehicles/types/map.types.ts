import { ObjectType, Field, ID, Float } from '@nestjs/graphql';
import { VehicleType, VehicleStatus } from '../../entities/vehicle.entity';

/**
 * Position on map with coordinates
 */
@ObjectType()
export class MapPosition {
  @Field(() => Float, { nullable: true })
  latitude?: number | null;

  @Field(() => Float, { nullable: true })
  longitude?: number | null;

  @Field(() => Float, { nullable: true })
  speed?: number | null;

  @Field(() => Float, { nullable: true })
  direction?: number | null;

  @Field(() => Date, { nullable: true })
  recordedAt?: Date | null;
}

/**
 * Vehicle on Map Type
 * Lightweight representation for map markers
 */
@ObjectType()
export class VehicleOnMap {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  operationId!: number;

  @Field(() => String)
  plate!: string;

  @Field(() => String, { nullable: true })
  model?: string | null;

  @Field(() => VehicleType)
  type!: VehicleType;

  @Field(() => VehicleStatus)
  status!: VehicleStatus;

  @Field(() => ID, { nullable: true })
  currentDeviceId?: number | null;

  @Field(() => MapPosition, { nullable: true })
  position?: MapPosition | null;
}

/**
 * Vehicle details for click event
 * Complete vehicle data with telemetry
 */
@ObjectType()
export class VehicleDetails {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  operationId!: number;

  @Field(() => String)
  plate!: string;

  @Field(() => String, { nullable: true })
  model?: string | null;

  @Field(() => Number, { nullable: true })
  year?: number | null;

  @Field(() => String, { nullable: true })
  color?: string | null;

  @Field(() => String, { nullable: true })
  chassis?: string | null;

  @Field(() => String)
  type!: string;

  @Field(() => String)
  status!: string;

  @Field(() => ID, { nullable: true })
  currentDeviceId?: number | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;

  @Field(() => MapPosition, { nullable: true })
  currentPosition?: MapPosition | null;

  @Field(() => String, { nullable: true })
  operationName?: string | null;
}

/**
 * Vehicle click event payload
 * Used in subscriptions
 */
@ObjectType()
export class VehicleClickEvent {
  @Field(() => ID)
  vehicleId!: number;

  @Field(() => Date)
  clickedAt!: Date;

  @Field(() => String, { nullable: true })
  clickedBy?: string | null;
}

/**
 * Position history point for a vehicle
 */
@ObjectType()
export class PositionHistoryPoint {
  @Field(() => Float)
  latitude!: number;

  @Field(() => Float)
  longitude!: number;

  @Field(() => Float, { nullable: true })
  speed?: number | null;

  @Field(() => Float, { nullable: true })
  direction?: number | null;

  @Field(() => Date)
  recordedAt!: Date;
}

/**
 * Vehicle position for real-time updates
 * Used in subscriptions
 */
@ObjectType()
export class VehiclePosition {
  @Field(() => ID)
  vehicleId!: number;

  @Field(() => ID)
  deviceId!: number;

  @Field(() => Float, { nullable: true })
  latitude?: number | null;

  @Field(() => Float, { nullable: true })
  longitude?: number | null;

  @Field(() => Float, { nullable: true })
  speed?: number | null;

  @Field(() => Float, { nullable: true })
  direction?: number | null;

  @Field(() => Date, { nullable: true })
  recordedAt?: Date | null;
}
