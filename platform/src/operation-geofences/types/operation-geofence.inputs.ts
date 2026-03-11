import { InputType, Field } from '@nestjs/graphql';
import { IsOptional } from 'class-validator';
import { OperationGeofenceStatus } from '../../entities/operation-geofence.entity';

@InputType()
export class UpdateOperationGeofenceInput {
  @Field(() => String, { nullable: true })
  @IsOptional()
  name?: string;

  @Field(() => String, { nullable: true })
  @IsOptional()
  type?: string;

  @Field(() => OperationGeofenceStatus, { nullable: true })
  @IsOptional()
  status?: OperationGeofenceStatus;
}
