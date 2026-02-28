import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { GqlExecutionContext } from '@nestjs/graphql';
import { Permission, hasPermission } from '../../common/rbac/permissions';
import { UserRole } from '../../entities/user.entity';
import { JwtPayload } from '../../auth/jwt.strategy';

export const PERMISSIONS_KEY = 'permissions';

/**
 * Decorator to specify required permissions for GraphQL resolvers
 */
export const RequirePermissions = (...permissions: Permission[]) => {
  return (target: object, propertyKey?: string, descriptor?: PropertyDescriptor) => {
    if (descriptor) {
      Reflect.defineMetadata(PERMISSIONS_KEY, permissions, descriptor.value);
    } else {
      Reflect.defineMetadata(PERMISSIONS_KEY, permissions, target);
    }
  };
};

/**
 * Guard to check permissions for alert event mutations (acknowledge/resolve)
 * Allows operator, admin, and owner roles
 */
@Injectable()
export class AlertEventPermissionGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const ctx = GqlExecutionContext.create(context);
    const { req } = ctx.getContext<{ req: { user?: JwtPayload } }>();
    const user = req.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // Super admin always passes
    if (user.role === UserRole.SUPER_ADMIN) {
      return true;
    }

    // operator, admin, and owner can acknowledge/resolve alerts
    const allowedRoles = [UserRole.OWNER, UserRole.ADMIN, UserRole.OPERATOR];
    if (!allowedRoles.includes(user.role as UserRole)) {
      throw new ForbiddenException('Only operator, admin and owner can manage alert events');
    }

    // Check specific permissions if defined
    const requiredPermissions = this.reflector.getAllAndOverride<Permission[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (requiredPermissions && requiredPermissions.length > 0) {
      const hasAllPermissions = requiredPermissions.every((perm) =>
        hasPermission(user.role as UserRole, perm),
      );
      if (!hasAllPermissions) {
        throw new ForbiddenException('Insufficient permissions');
      }
    }

    return true;
  }
}

/**
 * Guard for read-only operations on alert events
 * Allows viewer, operator, admin, and owner roles
 */
@Injectable()
export class AlertEventReadPermissionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const ctx = GqlExecutionContext.create(context);
    const { req } = ctx.getContext<{ req: { user?: JwtPayload } }>();
    const user = req.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // All authenticated roles can read alert events
    const readRoles = [
      UserRole.SUPER_ADMIN,
      UserRole.OWNER,
      UserRole.ADMIN,
      UserRole.OPERATOR,
      UserRole.VIEWER,
    ];

    if (!readRoles.includes(user.role as UserRole)) {
      throw new ForbiddenException('Not allowed to read alert events');
    }

    return true;
  }
}
