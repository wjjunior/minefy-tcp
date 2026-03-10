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

  @Field(() => String, { nullable: true })
  cnpj!: string | null;

  @Field(() => String, { nullable: true })
  email!: string | null;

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
  // users, operations, contracts, devices resolved via @ResolveField in tenants.resolver
}

/**
 * User GraphQL Type (simplified for tenant relations)
 */
@ObjectType('TenantUser')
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
@ObjectType('TenantOperation')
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
@ObjectType('TenantDevice')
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