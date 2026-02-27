import { ObjectType, Field, ID, registerEnumType } from '@nestjs/graphql';
import { UserRole, UserStatus } from '../../entities/user.entity';

// Register enums for GraphQL (if not already registered)
registerEnumType(UserRole, {
  name: 'UserRole',
  description: 'Perfil de usuário (super_admin, owner, admin, operator, viewer)',
});

registerEnumType(UserStatus, {
  name: 'UserStatus',
  description: 'Status do usuário (active, inactive, invited)',
});

/**
 * Tenant GraphQL Type (simplified)
 */
@ObjectType()
export class Tenant {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  name!: string;
}

/**
 * Operation GraphQL Type (simplified)
 */
@ObjectType()
export class Operation {
  @Field(() => ID)
  id!: number;

  @Field(() => String)
  name!: string;
}

/**
 * User GraphQL Type
 * Exclui campos sensíveis como passwordHash
 */
@ObjectType()
export class User {
  @Field(() => ID)
  id!: number;

  @Field(() => ID, { nullable: true })
  tenantId!: number | null;

  @Field(() => String)
  name!: string;

  @Field(() => String)
  email!: string;

  @Field(() => UserRole)
  role!: UserRole;

  @Field(() => String, { nullable: true })
  phone!: string | null;

  @Field(() => String, { nullable: true })
  avatar!: string | null;

  @Field(() => UserStatus)
  status!: UserStatus;

  @Field(() => Date, { nullable: true })
  lastLogin!: Date | null;

  @Field(() => Date)
  createdAt!: Date;

  @Field(() => Date)
  updatedAt!: Date;

  // Field resolvers
  @Field(() => Tenant, { nullable: true })
  tenant?: Tenant | null;

  @Field(() => [Operation])
  operations?: Operation[];
}