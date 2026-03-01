import { Controller, Post, Get, Patch, Delete, Body, Param, Query, ParseIntPipe, Req } from '@nestjs/common';
import { Request } from 'express';
import { VehiclesService } from './vehicles.service';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { ListVehicleDto } from './dto/list-vehicle.dto';
import { Roles } from '../common/rbac/roles.decorator';
import { UserRole } from '../entities/user.entity';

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

  /**
   * GET /api/vehicles/:id/details
   * Retorna dados completos do veículo incluindo:
   * - Informações do veículo
   * - Telemetria em tempo real
   * - Histórico de posições (últimas 24h)
   */
  @Get(':id/details')
  @Roles(UserRole.VIEWER, UserRole.OPERATOR, UserRole.OWNER, UserRole.ADMIN)
  async getVehicleDetails(@Param('id', ParseIntPipe) id: number, @Req() req: Request) {
    return this.svc.getVehicleDetails(id);
  }
}
