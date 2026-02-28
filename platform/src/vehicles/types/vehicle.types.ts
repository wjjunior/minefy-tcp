import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { VehicleType, VehicleStatus } from '../../entities/vehicle.entity';
import { Operation } from '../../operations/types/operation.types';
import { Device } from '../../devices/types/device.types';
import { PageInfo } from '../../common/graphql/pagination.types';

// Register enums for GraphQL
registerEnumType(VehicleType, {
  name: 'VehicleType',
  description: 'Tipo do veículo (truck, car, motorcycle, machine, other)',
});

registerEnumType(VehicleStatus, {
  name: 'VehicleStatus',
  description: 'Status do veículo (active, maintenance, inactive)',
});

/**
 * Vehicle GraphQL Type
 */
@ObjectType()
export class Vehicle {
  @Field(() => ID)
  id!: number;

  @Field(() => ID)
  operationId!: number;

  @Field(() => String)
  plate!: string;

  @Field(() => String, { nullable: true })
  model!: string | null;

  @Field(() => Number, { nullable: true })
  year!: number | null;

  @Field(() => VehicleType)
  type!: VehicleType;

  @Field(() => String, { nullable: true })
  color!: string | null;

  @Field(() => String, { nullable: true })
  chassis!: string | null;

  @Field(() => ID, { nullable: true })
  currentDriverId!: number | null;

  @Field(() => ID, { nullable: true })
  currentDeviceId!: number | null;

  @Field(() => VehicleStatus)
  status!: VehicleStatus;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;

  @Field(() => Operation, { nullable: true })
  operation?: Operation;

  @Field(() => Device, { nullable: true })
  currentDevice?: Device | null;
}

/**
 * Vehicle Edge Type (for pagination)
 */
@ObjectType()
export class VehicleEdge {
  @Field(() => Vehicle)
  node!: Vehicle;

  @Field(() => String)
  cursor!: string;
}

/**
 * Vehicle Connection Type (for pagination)
 */
@ObjectType()
export class VehicleConnection {
  @Field(() => [VehicleEdge])
  edges!: VehicleEdge[];

  @Field(() => PageInfo)
  pageInfo!: PageInfo;
}
