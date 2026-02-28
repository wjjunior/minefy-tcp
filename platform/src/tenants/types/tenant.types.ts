import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { TenantStatus } from '../../entities/tenant.entity';

// Register enums for GraphQL
registerEnumType(TenantStatus, {
  name: 'TenantStatus',
  description: 'Status do tenant (active, suspended, cancelled)',
});

/**
 * Tenant GraphQL Type
 */
@ObjectType()
export class Tenant {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  cnpj!: string;

  @Field(() => String)
  email!: string;

  @Field(() => String, { nullable: true })
  phone!: string | null;

  @Field(() => String, { nullable: true })
  logo!: string | null;

  @Field(() => TenantStatus)
  status!: TenantStatus;

  @Field(() => String, { nullable: true })
  settings!: string | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;

  // Field resolvers will be implemented in the resolver
  @Field(() => [User], { nullable: true })
  users?: User[];

  @Field(() => [Operation], { nullable: true })
  operations?: Operation[];

  @Field(() => [Contract], { nullable: true })
  contracts?: Contract[];

  @Field(() => [Device], { nullable: true })
  devices?: Device[];
}

/**
 * User GraphQL Type (simplified for relations)
 */
@ObjectType()
export class User {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  email!: string;
}

/**
 * Operation GraphQL Type (simplified for relations)
 */
@ObjectType()
export class Operation {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  type!: string;

  @Field(() => String)
  status!: string;
}

/**
 * Contract GraphQL Type (simplified for relations)
 */
@ObjectType()
export class Contract {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  status!: string;

  @Field(() => String)
  startDate!: string;

  @Field(() => String, { nullable: true })
  endDate!: string | null;

  @Field(() => Number)
  maxDevices!: number;
}

/**
 * Device GraphQL Type (simplified for relations)
 */
@ObjectType()
export class Device {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  imei!: string;

  @Field(() => Boolean)
  isActive!: boolean;

  @Field(() => String)
  registrationStatus!: string;
}