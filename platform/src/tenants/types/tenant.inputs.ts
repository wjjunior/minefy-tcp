import { InputType, Field, ID } from '@nestjs/graphql';
import { Type } from 'class-transformer';
import {
  IsString,
  IsEmail,
  IsOptional,
  IsObject,
  MinLength,
  MaxLength,
  Matches,
  ValidateNested,
} from 'class-validator';
import { TenantStatus } from '../../entities/tenant.entity';

/**
 * Tenant settings input for nested validation
 */
@InputType()
class TenantSettingsInput {
  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  timezone?: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  language?: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  currency?: string;
}

/**
 * Input for creating a new tenant
 */
@InputType()
export class CreateTenantInput {
  @Field(() => String)
  @IsString()
  @MinLength(2, { message: 'Name must be at least 2 characters' })
  @MaxLength(200, { message: 'Name must be at most 200 characters' })
  name!: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @Matches(/^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$|^\d{14}$/, {
    message: 'CNPJ must be in format XX.XXX.XXX/XXXX-XX or 14 digits',
  })
  cnpj?: string;

  @Field(() => String, { nullable: true })
  @IsEmail({}, { message: 'Invalid email format' })
  @IsOptional()
  email?: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(20, { message: 'Phone must be at most 20 characters' })
  phone?: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(500, { message: 'Logo URL must be at most 500 characters' })
  logo?: string;

  @Field(() => TenantSettingsInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => TenantSettingsInput)
  settings?: TenantSettingsInput;
}

/**
 * Input for updating an existing tenant
 */
@InputType()
export class UpdateTenantInput {
  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MinLength(2, { message: 'Name must be at least 2 characters' })
  @MaxLength(200, { message: 'Name must be at most 200 characters' })
  name?: string;

  @Field(() => String, { nullable: true })
  @IsEmail({}, { message: 'Invalid email format' })
  @IsOptional()
  email?: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(20, { message: 'Phone must be at most 20 characters' })
  phone?: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(500, { message: 'Logo URL must be at most 500 characters' })
  logo?: string;

  @Field(() => TenantSettingsInput, { nullable: true })
  @IsOptional()
  @ValidateNested()
  @Type(() => TenantSettingsInput)
  settings?: TenantSettingsInput;

  @Field(() => TenantStatus, { nullable: true })
  @IsOptional()
  status?: TenantStatus;
}

/**
 * Input for filtering tenants
 */
@InputType()
export class TenantFilter {
  @Field(() => TenantStatus, { nullable: true })
  @IsOptional()
  status?: TenantStatus;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  @MaxLength(100, { message: 'Search term must be at most 100 characters' })
  search?: string;
}
