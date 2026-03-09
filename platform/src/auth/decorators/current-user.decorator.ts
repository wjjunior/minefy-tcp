import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { JwtPayload } from '../jwt.strategy';

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtPayload => {
    // Try GraphQL context first
    try {
      const gqlCtx = GqlExecutionContext.create(ctx);
      const { req } = gqlCtx.getContext();
      if (req?.user) return req.user;
    } catch {
      // Not a GraphQL request
    }
    // Fall back to HTTP context
    const request = ctx.switchToHttp().getRequest();
    return request?.user;
  },
);
