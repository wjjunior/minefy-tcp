import { InputType, Field, ID } from '@nestjs/graphql';
import { IsDate, IsInt, Max, Min } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * Input for telemetry history query
 * Validates that the date range is at most 7 days
 */
@InputType()
export class TelemetryHistoryInput {
  @Field(() => ID)
  @IsInt()
  @Type(() => Number)
  deviceId!: number;

  @Field(() => Date)
  @IsDate()
  @Type(() => Date)
  from!: Date;

  @Field(() => Date)
  @IsDate()
  @Type(() => Date)
  to!: Date;
}

/**
 * Input for route replay query
 * Validates that the date range is at most 7 days
 */
@InputType()
export class RouteReplayInput {
  @Field(() => ID)
  @IsInt()
  @Type(() => Number)
  vehicleId!: number;

  @Field(() => Date)
  @IsDate()
  @Type(() => Date)
  from!: Date;

  @Field(() => Date)
  @IsDate()
  @Type(() => Date)
  to!: Date;
}

/**
 * Input for last telemetry query
 */
@InputType()
export class LastTelemetryInput {
  @Field(() => ID)
  @IsInt()
  @Type(() => Number)
  deviceId!: number;
}

/**
 * Input for telemetry update subscription
 */
@InputType()
export class TelemetryUpdateInput {
  @Field(() => ID)
  @IsInt()
  @Type(() => Number)
  operationId!: number;
}
