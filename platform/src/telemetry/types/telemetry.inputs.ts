import { InputType, Field, ID, Int } from '@nestjs/graphql';

/**
 * Input for filtering telemetry
 */
@InputType()
export class TelemetryFilter {
  @Field(() => ID, { nullable: true })
  deviceId?: number;

  @Field(() => Date, { nullable: true })
  startDate?: Date;

  @Field(() => Date, { nullable: true })
  endDate?: Date;

  @Field(() => Boolean, { nullable: true })
  hasPosition?: boolean;
}

/**
 * Input for pagination
 */
@InputType()
export class PaginationInput {
  @Field(() => Int, { defaultValue: 1 })
  page!: number;

  @Field(() => Int, { defaultValue: 50 })
  limit!: number;

  @Field(() => String, { nullable: true })
  sortBy?: string;

  @Field(() => String, { nullable: true })
  sortOrder?: 'ASC' | 'DESC';
}