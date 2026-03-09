import { ObjectType, Field } from '@nestjs/graphql';
import { User } from '../../users/types/user.types';

// Re-export User so existing imports continue to work
export { User };

/**
 * AuthPayload GraphQL Type
 * Retornado por mutations de login/refresh
 */
@ObjectType()
export class AuthPayload {
  @Field(() => String)
  accessToken!: string;

  @Field(() => String)
  refreshToken!: string;

  @Field(() => User)
  user!: User;

  @Field(() => Number)
  expiresIn!: number;
}
