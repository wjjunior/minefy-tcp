import { Body, Controller, Post } from '@nestjs/common';
import { UsersService } from './users.service';
import { CreateUserDto } from '@minefy/types/create-user.dto';
import { Roles } from '../common/rbac/roles.decorator';
import { UserRole } from '@minefy/types/user.entity';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/jwt.strategy';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  create(
    @Body() dto: CreateUserDto,
    @CurrentUser() caller: JwtPayload,
  ) {
    return this.usersService.create(dto, caller);
  }
}
