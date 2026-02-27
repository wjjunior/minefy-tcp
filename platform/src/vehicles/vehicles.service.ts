import { Injectable, NotFoundException, ForbiddenException, BadRequestException, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Vehicle, VehicleStatus, VehicleType } from '../entities/vehicle.entity';
import { Device, DeviceRegistrationStatus } from '../entities/device.entity';
import { CreateVehicleDto } from './dto/create-vehicle.dto';
import { UpdateVehicleDto } from './dto/update-vehicle.dto';
import { ListVehicleDto } from './dto/list-vehicle.dto';
import { Operation } from '../entities/operation.entity';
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

    // Validar placa única por tenant
    const tenantId = TenantContext.isSuperAdmin() ? op.tenantId : TenantContext.getTenantId();
    const existingVehicle = await this.vehicleRepo.findOne({
      where: { plate: dto.plate },
      relations: ['operation'],
    });
    if (existingVehicle && existingVehicle.operation?.tenantId === tenantId) {
      throw new ConflictException('Placa já existe neste tenant');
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

  async assignDeviceToVehicle(vehicleId: number, deviceId: number): Promise<Vehicle> {
    const vehicle = await this.vehicleRepo.findOne({ where: { id: vehicleId }, relations: ['operation'] });
    if (!vehicle) throw new NotFoundException('Vehicle not found');

    const device = await this.deviceRepo.findOne({ where: { id: deviceId } });
    if (!device) throw new NotFoundException('Device not found');

    // Verificar se device está pending/active
    if (![DeviceRegistrationStatus.PENDING, DeviceRegistrationStatus.ACTIVE].includes(device.registrationStatus)) {
      throw new BadRequestException('Device must be in PENDING or ACTIVE status');
    }

    // Validar tenant
    const tenantId = TenantContext.isSuperAdmin() ? null : TenantContext.getTenantId();
    if (tenantId != null) {
      if (vehicle.operation?.tenantId !== tenantId) {
        throw new ForbiddenException('Vehicle belongs to another tenant');
      }
      if (device.tenantId !== null && device.tenantId !== tenantId) {
        throw new ForbiddenException('Device belongs to another tenant');
      }
    }

    // Atualizar device.tenant_id se pending
    if (device.registrationStatus === DeviceRegistrationStatus.PENDING) {
      device.tenantId = vehicle.operation?.tenantId ?? null;
      device.registrationStatus = DeviceRegistrationStatus.ACTIVE;
      await this.deviceRepo.save(device);
    }

    // Atualizar vehicle
    vehicle.currentDeviceId = deviceId;
    return this.vehicleRepo.save(vehicle);
  }
}
