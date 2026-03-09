import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { GqlExecutionContext } from '@nestjs/graphql';
import { TenantContext, TenantStore } from './tenant.context';
import { JwtPayload } from '../../auth/jwt.strategy';

/**
 * Interceptor that sets up AsyncLocalStorage-based TenantContext
 * after JwtAuthGuard has authenticated the user.
 *
 * This MUST run as an interceptor (not middleware) because middleware
 * executes before guards, and req.user is only available after
 * Passport/JwtAuthGuard has validated the JWT.
 */
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    let request: any;
    try {
      const ctx = GqlExecutionContext.create(context);
      const req = ctx.getContext()?.req;
      if (req) request = req;
    } catch {
      // Not a GraphQL request
    }
    if (!request) {
      request = context.switchToHttp().getRequest();
    }

    const user: JwtPayload | undefined = request?.user;
    if (!user) {
      // Public route — no tenant context needed
      return next.handle();
    }

    const store: TenantStore = {
      tenantId: user.tenantId,
      role: user.role,
      userId: user.sub,
    };

    return new Observable((subscriber) => {
      TenantContext.run(store, () => {
        next.handle().subscribe(subscriber);
      });
    });
  }
}
