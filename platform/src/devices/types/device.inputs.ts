import { InputType, Field } from '@nestjs/graphql';
import { DeviceRegistrationStatus } from '../../entities/device.entity';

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

@InputType()
export class DeviceFilter {
  @Field(() => DeviceRegistrationStatus, { nullable: true })
  registrationStatus?: DeviceRegistrationStatus;

  @Field(() => Boolean, { nullable: true })
  isActive?: boolean;

  @Field(() => String, { nullable: true })
  search?: string;
}
