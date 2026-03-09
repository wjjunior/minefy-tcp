import { InputType, Field, ID } from '@nestjs/graphql';
import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MinLength,
  IsArray,
} from 'class-validator';
import { UserRole, UserStatus } from '../../entities/user.entity';

/**
 * Input para convidar usuário (invite)
 */
@InputType()
export class InviteUserInput {
  @Field(() => String)
  @IsString()
  @IsNotEmpty()
  name!: string;

  @Field(() => String)
  @IsEmail()
  email!: string;

  @Field(() => UserRole)
  @IsEnum(UserRole)
  role!: UserRole;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  phone?: string;
}

/**
 * Input para atualizar usuário
 */
@InputType()
export class UpdateUserInput {
  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  name?: string;

  @Field(() => UserRole, { nullable: true })
  @IsEnum(UserRole)
  @IsOptional()
  role?: UserRole;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  phone?: string;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  avatar?: string;

  @Field(() => UserStatus, { nullable: true })
  @IsEnum(UserStatus)
  @IsOptional()
  status?: UserStatus;
}

/**
 * Filtro para query users
 */
@InputType()
export class UserFilter {
  @Field(() => UserRole, { nullable: true })
  @IsEnum(UserRole)
  @IsOptional()
  role?: UserRole;

  @Field(() => UserStatus, { nullable: true })
  @IsEnum(UserStatus)
  @IsOptional()
  status?: UserStatus;

  @Field(() => String, { nullable: true })
  @IsString()
  @IsOptional()
  search?: string; // nome ou email
}

/**
 * Input para atribuir operações a usuário
 */
@InputType()
export class AssignOperationsToUserInput {
  @Field(() => ID)
  @IsNotEmpty()
  userId!: number;

  @Field(() => [ID])
  @IsArray()
  operationIds!: number[];
}