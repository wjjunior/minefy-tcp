import { InputType, Field, ID } from '@nestjs/graphql';
import { DeviceRegistrationStatus } from '../../entities/device.entity';

/**
 * Input for creating a new device
 */
@InputType()
export class CreateDeviceInput {
  @Field(() => String)
  imei!: string;

  @Field(() => Number, { nullable: true })
  hwVersion?: number;

  @Field(() => Number, { nullable: true })
  fwVersion?: number;

  @Field(() => Number, { nullable: true })
  deviceId?: number;

  @Field(() => DeviceRegistrationStatus, { nullable: true })
  registrationStatus?: DeviceRegistrationStatus;

  @Field(() => Date, { nullable: true })
  firstSeen?: Date;

  @Field(() => Date, { nullable: true })
  lastSeen?: Date;

  @Field(() => Boolean, { nullable: true })
  isActive?: boolean;
}

/**
 * Input for updating an existing device
 */
@InputType()
export class UpdateDeviceInput {
  @Field(() => String, { nullable: true })
  imei?: string;

  @Field(() => Number, { nullable: true })
  hwVersion?: number;

  @Field(() => Number, { nullable: true })
  fwVersion?: number;

  @Field(() => Number, { nullable: true })
  deviceId?: number;

  @Field(() => DeviceRegistrationStatus, { nullable: true })
  registrationStatus?: DeviceRegistrationStatus;

  @Field(() => Date, { nullable: true })
  lastSeen?: Date;

  @Field(() => Boolean, { nullable: true })
  isActive?: boolean;
}

/**
 * Input for filtering devices
 */
@InputType()
export class DeviceFilter {
  @Field(() => DeviceRegistrationStatus, { nullable: true })
  registrationStatus?: DeviceRegistrationStatus;

  @Field(() => Boolean, { nullable: true })
  isActive?: boolean;

  @Field(() => String, { nullable: true })
  search?: string;
}
