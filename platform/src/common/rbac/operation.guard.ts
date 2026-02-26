import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import { UserRole } from '../../entities/user.entity';
import { JwtPayload } from '../../auth/jwt.strategy';

/**
 * Guard that checks if operator/viewer users have access to the
 * requested operation. Extracts operationId from route params.
 *
 * Usage: @UseGuards(OperationGuard) on controllers that take :operationId
 *
 * super_admin, owner, admin → always pass (full tenant access)
 * operator, viewer → must be in user_operations for that operation
 */
@Injectable()
export class OperationGuard implements CanActivate {
  constructor(private readonly dataSource: DataSource) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user: JwtPayload = request.user;

    if (!user) {
      return false;
    }

    // Roles with full tenant access
    const fullAccessRoles: UserRole[] = [
      UserRole.SUPER_ADMIN,
      UserRole.OWNER,
      UserRole.ADMIN,
    ];
    if (fullAccessRoles.includes(user.role)) {
      return true;
    }

    // Extract operationId from route params
    const operationId = Number(
      request.params.operationId || request.params.operation_id,
    );
    if (!operationId) {
      // No operation in route — let other guards handle
      return true;
    }

    // Check user_operations junction table via COUNT to avoid loading all operations
    const count = await this.dataSource
      .createQueryBuilder()
      .select('1')
      .from('user_operations', 'uo')
      .where('uo.user_id = :userId AND uo.operation_id = :operationId', {
        userId: user.sub,
        operationId,
      })
      .getCount();

    if (count === 0) {
      throw new ForbiddenException(
        'You do not have access to this operation',
      );
    }

    return true;
  }
}
