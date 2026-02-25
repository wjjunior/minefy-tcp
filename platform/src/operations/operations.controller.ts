import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Delete,
  ParseIntPipe,
  Query,
} from '@nestjs/common';
import { OperationsService } from './operations.service';
import { CreateOperationDto } from './dto/create-operation.dto';
import { UpdateOperationDto } from './dto/update-operation.dto';
import { ListOperationsDto } from './dto/list-operation.dto';
import { Roles } from '../common/rbac/roles.decorator';
import { UserRole } from '../entities/user.entity';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtPayload } from '../auth/jwt.strategy';

@Controller('operations')
export class OperationsController {
  constructor(private readonly ops: OperationsService) {}

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  create(@Body() dto: CreateOperationDto, @CurrentUser() caller: JwtPayload) {
    return this.ops.create(dto, caller);
  }

  @Get()
  @Roles(UserRole.VIEWER, UserRole.OWNER, UserRole.ADMIN)
  findAll(@Query() query: ListOperationsDto) {
    return this.ops.findAll(query);
  }

  @Get(':id')
  @Roles(UserRole.VIEWER, UserRole.OWNER, UserRole.ADMIN)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.ops.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateOperationDto) {
    return this.ops.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.ops.remove(id);
  }
}
