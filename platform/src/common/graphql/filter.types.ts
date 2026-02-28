import { Field, InputType } from '@nestjs/graphql';
import { IsOptional, IsString } from 'class-validator';

@InputType()
export class StringFilter {
  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  eq?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  ne?: string;

  @Field(() => [String], { nullable: true })
  @IsOptional()
  in?: string[];

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  contains?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  startsWith?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  @IsString()
  endsWith?: string;
}

@InputType()
export class NumberFilter {
  @Field(() => Number, { nullable: true })
  @IsOptional()
  eq?: number;

  @Field(() => Number, { nullable: true })
  @IsOptional()
  ne?: number;

  @Field(() => Number, { nullable: true })
  @IsOptional()
  gt?: number;

  @Field(() => Number, { nullable: true })
  @IsOptional()
  gte?: number;

  @Field(() => Number, { nullable: true })
  @IsOptional()
  lt?: number;

  @Field(() => Number, { nullable: true })
  @IsOptional()
  lte?: number;

  @Field(() => [Number], { nullable: true })
  @IsOptional()
  in?: number[];
}

@InputType()
export class DateFilter {
  @Field(() => Date, { nullable: true })
  @IsOptional()
  eq?: Date;

  @Field(() => Date, { nullable: true })
  @IsOptional()
  ne?: Date;

  @Field(() => Date, { nullable: true })
  @IsOptional()
  gt?: Date;

  @Field(() => Date, { nullable: true })
  @IsOptional()
  gte?: Date;

  @Field(() => Date, { nullable: true })
  @IsOptional()
  lt?: Date;

  @Field(() => Date, { nullable: true })
  @IsOptional()
  lte?: Date;
}

@InputType()
export class BooleanFilter {
  @Field(() => Boolean, { nullable: true })
  @IsOptional()
  eq?: boolean;
}
