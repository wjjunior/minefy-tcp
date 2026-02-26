import { Controller, Post, Get, Patch, Delete, Body, Param, Query, ParseIntPipe } from '@nestjs/common';
import { VehiclesService } from './vehicles.service';
import { CreateVehicleDto } from '@minefy/types/create-vehicle.dto';
import { UpdateVehicleDto } from '@minefy/types/update-vehicle.dto';
import { ListVehicleDto } from '@minefy/types/list-vehicle.dto';
import { Roles } from '../common/rbac/roles.decorator';
import { UserRole } from '@minefy/types/user.entity';

@Controller('vehicles')
export class VehiclesController {
  constructor(private readonly svc: VehiclesService) {}

  @Post()
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  create(@Body() dto: CreateVehicleDto) {
    return this.svc.create(dto);
  }

  @Get()
  @Roles(UserRole.VIEWER, UserRole.OWNER, UserRole.ADMIN)
  findAll(@Query() query: ListVehicleDto) {
    return this.svc.findAll(query);
  }

  @Get(':id')
  @Roles(UserRole.VIEWER, UserRole.OWNER, UserRole.ADMIN)
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.svc.findOne(id);
  }

  @Patch(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  update(@Param('id', ParseIntPipe) id: number, @Body() dto: UpdateVehicleDto) {
    return this.svc.update(id, dto);
  }

  @Delete(':id')
  @Roles(UserRole.OWNER, UserRole.ADMIN)
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.svc.remove(id);
  }
}
