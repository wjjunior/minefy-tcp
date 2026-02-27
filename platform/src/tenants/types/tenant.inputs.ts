import { InputType, Field, ID } from '@nestjs/graphql';
import { TenantStatus } from '../../entities/tenant.entity';

/**
 * Input for creating a new tenant
 */
@InputType()
export class CreateTenantInput {
  @Field(() => String)
  name!: string;

  @Field(() => String)
  cnpj!: string;

  @Field(() => String)
  email!: string;

  @Field(() => String, { nullable: true })
  phone?: string;

  @Field(() => String, { nullable: true })
  logo?: string;

  @Field(() => String, { nullable: true })
  settings?: string;
}

/**
 * Input for updating an existing tenant
 */
@InputType()
export class UpdateTenantInput {
  @Field(() => String, { nullable: true })
  name?: string;

  @Field(() => String, { nullable: true })
  email?: string;

  @Field(() => String, { nullable: true })
  phone?: string;

  @Field(() => String, { nullable: true })
  logo?: string;

  @Field(() => String, { nullable: true })
  settings?: string;

  @Field(() => TenantStatus, { nullable: true })
  status?: TenantStatus;
}

/**
 * Input for filtering tenants
 */
@InputType()
export class TenantFilter {
  @Field(() => TenantStatus, { nullable: true })
  status?: TenantStatus;

  @Field(() => String, { nullable: true })
  search?: string;
}