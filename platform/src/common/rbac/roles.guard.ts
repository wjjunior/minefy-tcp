import { Injectable, CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { UserRole } from '../../entities/user.entity';
import { ROLES_KEY } from './roles.decorator';
import { JwtPayload } from '../../auth/jwt.strategy';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    // No @Roles() decorator → allow all authenticated users
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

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
    const user: JwtPayload = request?.user;

    if (!user) {
      return false;
    }

    // Super admin always passes
    if (user.role === UserRole.SUPER_ADMIN) {
      return true;
    }

    return requiredRoles.includes(user.role);
  }
}
