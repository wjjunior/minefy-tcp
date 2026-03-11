import { InputType, Field, ID, Int } from '@nestjs/graphql';
import { IsNotEmpty, IsOptional } from 'class-validator';

@InputType()
export class TripsFilterInput {
  @Field(() => ID)
  @IsNotEmpty()
  operationId!: number;

  @Field()
  @IsNotEmpty()
  startDate!: Date;

  @Field()
  @IsNotEmpty()
  endDate!: Date;

  @Field(() => ID, { nullable: true })
  @IsOptional()
  vehicleId?: number;

  @Field(() => Int, { nullable: true, defaultValue: 50 })
  @IsOptional()
  limit?: number;

  @Field(() => Int, { nullable: true, defaultValue: 0 })
  @IsOptional()
  offset?: number;
}
