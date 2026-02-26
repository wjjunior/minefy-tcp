import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Vehicle, VehicleStatus, VehicleType } from '@minefy/types/vehicle.entity';
import { CreateVehicleDto } from '@minefy/types/create-vehicle.dto';
import { UpdateVehicleDto } from '@minefy/types/update-vehicle.dto';
import { ListVehicleDto } from '@minefy/types/list-vehicle.dto';
import { Operation } from '@minefy/types/operation.entity';
import { Device } from '@minefy/types/device.entity';
import { TenantContext } from '../common/tenant/tenant.context';

@Injectable()
export class VehiclesService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicleRepo: Repository<Vehicle>,
    @InjectRepository(Operation) private readonly opRepo: Repository<Operation>,
    @InjectRepository(Device) private readonly deviceRepo: Repository<Device>,
  ) {}

  async create(dto: CreateVehicleDto): Promise<Vehicle> {
    const op = await this.opRepo.findOne({ where: { id: dto.operationId } });
    if (!op) throw new NotFoundException('Operation not found');

    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || op.tenantId !== tenantId) throw new ForbiddenException('Not allowed');
    }

    let device = null;
    if (dto.currentDeviceId) {
      device = await this.deviceRepo.findOne({ where: { id: dto.currentDeviceId } });
      if (!device) throw new NotFoundException('Device not found');
      // Ensure device tenant matches (if tenanted)
      if (!TenantContext.isSuperAdmin()) {
        const tenantId = TenantContext.getTenantId();
        if (device.tenantId !== null && device.tenantId !== tenantId) {
          throw new ForbiddenException('Device belongs to another tenant');
        }
      }
    }

    const v = this.vehicleRepo.create();
    v.operationId = dto.operationId;
    v.plate = dto.plate;
    v.model = dto.model ?? null;
    v.year = dto.year ?? null;
    v.type = dto.type ?? VehicleType.OTHER;
    v.color = dto.color ?? null;
    v.chassis = dto.chassis ?? null;
    v.currentDeviceId = dto.currentDeviceId ?? null;
    v.status = dto.status ?? VehicleStatus.ACTIVE;

    try {
      return await this.vehicleRepo.save(v);
    } catch (err) {
      throw new BadRequestException('Failed to create vehicle');
    }
  }

  async findAll(query: ListVehicleDto): Promise<Vehicle[]> {
    const qb = this.vehicleRepo.createQueryBuilder('v');

    if (query?.operationId) {
      qb.andWhere('v.operation_id = :opid', { opid: query.operationId });
    }

    if (query?.plate) {
      qb.andWhere('v.plate ILIKE :plate', { plate: `%${query.plate}%` });
    }

    // join operation to enforce tenant
    qb.leftJoinAndSelect('v.operation', 'op');
    qb.leftJoinAndSelect('v.currentDevice', 'device');

    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId != null) qb.andWhere('op.tenant_id = :tid', { tid: tenantId });
    }

    const page = query?.page ?? 1;
    const limit = query?.limit ?? 25;
    qb.skip((page - 1) * limit).take(limit);

    return qb.getMany();
  }

  async findOne(id: number): Promise<Vehicle> {
    const v = await this.vehicleRepo.findOne({ where: { id }, relations: ['operation', 'currentDevice'] });
    if (!v) throw new NotFoundException('Vehicle not found');

    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || v.operation?.tenantId !== tenantId) throw new ForbiddenException('Not allowed');
    }

    return v;
  }

  async update(id: number, dto: UpdateVehicleDto): Promise<Vehicle> {
    const v = await this.vehicleRepo.findOne({ where: { id } });
    if (!v) throw new NotFoundException('Vehicle not found');

    const op = await this.opRepo.findOne({ where: { id: v.operationId } });
    if (!op) throw new NotFoundException('Operation not found');

    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || op.tenantId !== tenantId) throw new ForbiddenException('Not allowed');
    }

    if (dto.currentDeviceId) {
      const device = await this.deviceRepo.findOne({ where: { id: dto.currentDeviceId } });
      if (!device) throw new NotFoundException('Device not found');
      if (!TenantContext.isSuperAdmin()) {
        const tenantId = TenantContext.getTenantId();
        if (device.tenantId !== null && device.tenantId !== tenantId) {
          throw new ForbiddenException('Device belongs to another tenant');
        }
      }
    }

    Object.assign(v, dto);
    return this.vehicleRepo.save(v);
  }

  async remove(id: number): Promise<void> {
    const v = await this.vehicleRepo.findOne({ where: { id }, relations: ['operation'] });
    if (!v) throw new NotFoundException('Vehicle not found');

    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || v.operation?.tenantId !== tenantId) throw new ForbiddenException('Not allowed');
    }

    await this.vehicleRepo.remove(v);
  }
}
