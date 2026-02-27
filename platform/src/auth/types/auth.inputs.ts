import { InputType, Field } from '@nestjs/graphql';
import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';

/**
 * Input para mutation login
 */
@InputType()
export class LoginInput {
  @Field(() => String)
  @IsEmail()
  email!: string;

  @Field(() => String)
  @IsString()
  @IsNotEmpty()
  password!: string;
}

/**
 * Input para mutation refreshToken
 */
@InputType()
export class RefreshTokenInput {
  @Field(() => String)
  @IsString()
  @IsNotEmpty()
  token!: string;
}

/**
 * Input para mutation forgotPassword
 */
@InputType()
export class ForgotPasswordInput {
  @Field(() => String)
  @IsEmail()
  email!: string;
}

/**
 * Input para mutation resetPassword
 */
@InputType()
export class ResetPasswordInput {
  @Field(() => String)
  @IsString()
  @IsNotEmpty()
  token!: string;

  @Field(() => String)
  @IsString()
  @MinLength(8)
  password!: string;
}

/**
 * Input para mutation logout (pode ser vazio, apenas requer autenticação)
 */
@InputType()
export class LogoutInput {
  // Pode ser vazio, apenas para consistência GraphQL
  @Field(() => Boolean, { nullable: true })
  allDevices?: boolean;
}