import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole } from '../../entities/user.entity';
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
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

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

    // Check user_operations junction table
    const userWithOps = await this.userRepository.findOne({
      where: { id: user.sub },
      relations: ['operations'],
    });

    if (!userWithOps) {
      throw new ForbiddenException('User not found');
    }

    const hasAccess = userWithOps.operations.some(
      (op) => op.id === operationId,
    );

    if (!hasAccess) {
      throw new ForbiddenException(
        'You do not have access to this operation',
      );
    }

    return true;
  }
}
