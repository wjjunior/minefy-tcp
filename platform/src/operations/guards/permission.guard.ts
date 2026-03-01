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
 * Guard to check permissions for GraphQL operations
 * Only allows owner and admin roles for mutations
 */
@Injectable()
export class PermissionGuard implements CanActivate {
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

<<<<<<< HEAD
    // Only owner and admin allowed for operation mutations
    const allowedRoles = [UserRole.OWNER, UserRole.ADMIN];
    if (!allowedRoles.includes(user.role as UserRole)) {
      throw new ForbiddenException('Only owner and admin can manage operations');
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
 * Guard for read-only operations (allows viewer, operator, admin, owner)
 */
@Injectable()
export class ReadPermissionGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const ctx = GqlExecutionContext.create(context);
    const { req } = ctx.getContext<{ req: { user?: JwtPayload } }>();
    const user = req.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // All authenticated roles can read operations
    const readRoles = [
      UserRole.SUPER_ADMIN,
      UserRole.OWNER,
      UserRole.ADMIN,
      UserRole.OPERATOR,
      UserRole.VIEWER,
    ];

    if (!readRoles.includes(user.role as UserRole)) {
      throw new ForbiddenException('Not allowed to read operations');
    }

    return true;
  }
}
