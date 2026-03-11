import { ObjectType, Field, ID, Int, registerEnumType } from '@nestjs/graphql';

export enum TripStatus {
  COMPLETE = 'complete',
  IN_PROGRESS = 'in_progress',
}

registerEnumType(TripStatus, {
  name: 'TripStatus',
});

@ObjectType()
export class Trip {
  @Field(() => String)
  id!: string;

  @Field(() => ID)
  vehicleId!: number;

  @Field(() => String)
  vehiclePlate!: string;

  @Field(() => Int)
  originGeofenceId!: number;

  @Field(() => String, { nullable: true })
  originName!: string | null;

  @Field(() => String, { nullable: true })
  originType!: string | null;

  @Field(() => Int)
  destinationGeofenceId!: number;

  @Field(() => String, { nullable: true })
  destinationName!: string | null;

  @Field(() => String, { nullable: true })
  destinationType!: string | null;

  @Field()
  loadStartAt!: Date;

  @Field({ nullable: true })
  loadEndAt?: Date;

  @Field({ nullable: true })
  unloadStartAt?: Date;

  @Field({ nullable: true })
  unloadEndAt?: Date;

  @Field(() => Int, { nullable: true })
  queueTimeSecs?: number;

  @Field(() => Int, { nullable: true })
  loadingTimeSecs?: number;

  @Field(() => Int, { nullable: true })
  travelTimeSecs?: number;

  @Field(() => Int, { nullable: true })
  totalCycleTimeSecs?: number;

  @Field(() => TripStatus)
  status!: TripStatus;
}

@ObjectType()
export class TripConnection {
  @Field(() => [Trip])
  items!: Trip[];

  @Field(() => Int)
  total!: number;

  @Field(() => Int)
  unclassifiedCount!: number;
}

@ObjectType()
export class SankeyFlow {
  @Field(() => Int)
  originGeofenceId!: number;

  @Field(() => String)
  originName!: string;

  @Field(() => Int)
  destinationGeofenceId!: number;

  @Field(() => String)
  destinationName!: string;

  @Field(() => Int)
  tripCount!: number;

  @Field(() => Int)
  avgTravelTimeSecs!: number;
}

@ObjectType()
export class SankeyData {
  @Field(() => [SankeyFlow])
  flows!: SankeyFlow[];

  @Field()
  computedAt!: Date;

  @Field(() => Int)
  unclassifiedCount!: number;
}
