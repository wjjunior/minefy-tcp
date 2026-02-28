import { InputType, Field, ID } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import {
  IsString,
  IsOptional,
  IsInt,
  IsBoolean,
  IsEnum,
  IsDate,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { DeviceRegistrationStatus } from '../../entities/device.entity';

/**
 * Input for creating a new device
 */
@InputType()
export class CreateDeviceInput {
  @Field(() => String)
  @IsString()
  @MinLength(14, { message: 'IMEI must be at least 14 characters' })
  @MaxLength(16, { message: 'IMEI must be at most 16 characters' })
  @Matches(/^[0-9]+$/, { message: 'IMEI must contain only digits' })
  imei!: string;

  @Field(() => Number, { nullable: true })
  @IsInt()
  @IsOptional()
  hwVersion?: number;

  @Field(() => Number, { nullable: true })
  @IsInt()
  @IsOptional()
  fwVersion?: number;

  @Field(() => Number, { nullable: true })
  @IsInt()
  @IsOptional()
  deviceId?: number;

  @Field(() => DeviceRegistrationStatus, { nullable: true })
  @IsEnum(DeviceRegistrationStatus)
  @IsOptional()
  registrationStatus?: DeviceRegistrationStatus;

  @Field(() => Date, { nullable: true })
  @IsDate()
  @IsOptional()
  firstSeen?: Date;

  @Field(() => Date, { nullable: true })
  @IsDate()
  @IsOptional()
  lastSeen?: Date;

  @Field(() => Boolean, { nullable: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

/**
 * Input for updating an existing device
 */
@InputType()
export class UpdateDeviceInput {
  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MinLength(14, { message: 'IMEI must be at least 14 characters' })
  @MaxLength(16, { message: 'IMEI must be at most 16 characters' })
  @Matches(/^[0-9]+$/, { message: 'IMEI must contain only digits' })
  imei?: string;

  @Field(() => Number, { nullable: true })
  @IsInt()
  @IsOptional()
  hwVersion?: number;

  @Field(() => Number, { nullable: true })
  @IsInt()
  @IsOptional()
  fwVersion?: number;

  @Field(() => Number, { nullable: true })
  @IsInt()
  @IsOptional()
  deviceId?: number;

  @Field(() => DeviceRegistrationStatus, { nullable: true })
  @IsEnum(DeviceRegistrationStatus)
  @IsOptional()
  registrationStatus?: DeviceRegistrationStatus;

  @Field(() => Date, { nullable: true })
  @IsDate()
  @IsOptional()
  lastSeen?: Date;

  @Field(() => Boolean, { nullable: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

/**
 * Input for filtering devices
 */
@InputType()
export class DeviceFilter {
  @Field(() => DeviceRegistrationStatus, { nullable: true })
  @IsEnum(DeviceRegistrationStatus)
  @IsOptional()
  registrationStatus?: DeviceRegistrationStatus;

  @Field(() => Boolean, { nullable: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(100, { message: 'Search term must be at most 100 characters' })
  search?: string;
}
