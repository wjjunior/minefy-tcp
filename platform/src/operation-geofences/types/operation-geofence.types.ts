import { ObjectType, Field, ID, Int, registerEnumType } from '@nestjs/graphql';
import { OperationGeofenceStatus } from '../../entities/operation-geofence.entity';

registerEnumType(OperationGeofenceStatus, {
  name: 'OperationGeofenceStatus',
  description: 'Status of an operation geofence registration',
});

@ObjectType()
export class OperationGeofenceType {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  operationId!: number;

  @Field(() => Int)
  deviceGeofenceId!: number;

  @Field(() => String, { nullable: true })
  name!: string | null;

  @Field(() => String, { nullable: true })
  type!: string | null;

  @Field(() => OperationGeofenceStatus)
  status!: OperationGeofenceStatus;

  @Field()
  createdAt!: Date;

  @Field()
  updatedAt!: Date;
}
