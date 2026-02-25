import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { TenantContext, TenantStore } from './tenant.context';
import { JwtPayload } from '../../auth/jwt.strategy';

@Injectable()
export class TenantMiddleware implements NestMiddleware {
  use(req: Request, _res: Response, next: NextFunction): void {
    const user = (req as unknown as { user?: JwtPayload }).user;
    if (!user) {
      // Public route — no tenant context
      next();
      return;
    }

    const store: TenantStore = {
      tenantId: user.tenantId,
      role: user.role,
      userId: user.sub,
    };

    TenantContext.run(store, () => next());
  }
}
