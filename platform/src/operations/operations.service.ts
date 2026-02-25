import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Operation } from '../entities/operation.entity';
import { CreateOperationDto } from './dto/create-operation.dto';
import { UpdateOperationDto } from './dto/update-operation.dto';
import { ListOperationsDto } from './dto/list-operation.dto';
import { JwtPayload } from '../auth/jwt.strategy';
import { TenantContext } from '../common/tenant/tenant.context';

@Injectable()
export class OperationsService {
  constructor(
    @InjectRepository(Operation) private readonly opRepo: Repository<Operation>,
  ) {}

  async create(dto: CreateOperationDto, caller: JwtPayload): Promise<Operation> {
    const op = this.opRepo.create({
      name: dto.name,
      type: dto.type,
      address: dto.address ?? null,
      contractId: dto.contractId ?? null,
      timezone: dto.timezone,
      status: dto.status ?? undefined,
      settings: dto.settings ?? null,
      centerPoint: dto.centerPoint ?? null,
      area: dto.area ?? null,
      tenantId: caller.tenantId,
    } as Partial<Operation>);

    return this.opRepo.save(op);
  }

  async findAll(query: ListOperationsDto): Promise<Operation[]> {
    const qb = this.opRepo.createQueryBuilder('op');

    if (query?.name) {
      qb.andWhere('op.name ILIKE :name', { name: `%${query.name}%` });
    }

    if (query?.contractId) {
      qb.andWhere('op.contract_id = :cid', { cid: query.contractId });
    }

    // Multi-tenant: non-super-admins only see their tenant
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId != null) qb.andWhere('op.tenant_id = :tid', { tid: tenantId });
    }

    const page = query?.page ?? 1;
    const limit = query?.limit ?? 25;

    qb.skip((page - 1) * limit).take(limit);

    return qb.getMany();
  }

  async findOne(id: number): Promise<Operation> {
    const op = await this.opRepo.findOne({ where: { id } });
    if (!op) throw new NotFoundException('Operation not found');

    // Ensure tenant allowed
    this.ensureTenantAllowed(op);

    return op;
  }

  private ensureTenantAllowed(op: Operation): void {
    if (TenantContext.isSuperAdmin()) return;
    const tenantId = TenantContext.getTenantId();
    if (tenantId == null || op.tenantId !== tenantId) {
      throw new ForbiddenException('Not allowed');
    }
  }

  async update(id: number, dto: UpdateOperationDto): Promise<Operation> {
    const op = await this.opRepo.findOne({ where: { id } });
    if (!op) throw new NotFoundException('Operation not found');
    this.ensureTenantAllowed(op);

    Object.assign(op, dto);
    return this.opRepo.save(op);
  }

  async remove(id: number): Promise<void> {
    const op = await this.opRepo.findOne({ where: { id } });
    if (!op) throw new NotFoundException('Operation not found');
    this.ensureTenantAllowed(op);

    await this.opRepo.remove(op);
  }
}
