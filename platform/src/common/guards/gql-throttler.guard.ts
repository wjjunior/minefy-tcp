import { ExecutionContext, Injectable } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { ThrottlerGuard } from '@nestjs/throttler';

@Injectable()
export class GqlThrottlerGuard extends ThrottlerGuard {
  getRequestResponse(context: ExecutionContext) {
    const gqlCtx = GqlExecutionContext.create(context);
    const ctx = gqlCtx.getContext();

    // GraphQL context has req/res
    if (ctx.req) {
      return { req: ctx.req, res: ctx.res };
    }

    // Plain HTTP context (health check, etc.)
    const http = context.switchToHttp();
    return { req: http.getRequest(), res: http.getResponse() };
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Skip throttling for non-GraphQL HTTP requests (e.g. /health)
    const type = context.getType<string>();
    if (type === 'http') {
      return true;
    }
    return super.canActivate(context);
  }
}
