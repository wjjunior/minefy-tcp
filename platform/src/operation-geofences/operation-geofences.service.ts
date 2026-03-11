import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OperationGeofence, OperationGeofenceStatus } from '../entities/operation-geofence.entity';
import { Operation } from '../entities/operation.entity';
import { TenantContext } from '../common/tenant/tenant.context';

@Injectable()
export class OperationGeofencesService {
  constructor(
    @InjectRepository(OperationGeofence)
    private readonly repo: Repository<OperationGeofence>,
    @InjectRepository(Operation)
    private readonly opRepo: Repository<Operation>,
  ) {}

  async findByOperation(operationId: number): Promise<OperationGeofence[]> {
    await this.validateOperationAccess(operationId);
    return this.repo.find({
      where: { operationId },
      order: { deviceGeofenceId: 'ASC' },
    });
  }

  async getTypes(operationId: number): Promise<string[]> {
    await this.validateOperationAccess(operationId);

    const results = await this.repo
      .createQueryBuilder('og')
      .select('DISTINCT og.type', 'type')
      .where('og.operation_id = :operationId', { operationId })
      .andWhere('og.type IS NOT NULL')
      .orderBy('og.type', 'ASC')
      .getRawMany();

    return results.map((r) => r.type as string);
  }

  async update(
    id: number,
    data: { name?: string; type?: string; status?: OperationGeofenceStatus },
  ): Promise<OperationGeofence> {
    const geofence = await this.repo.findOne({
      where: { id },
      relations: ['operation'],
    });

    if (!geofence) {
      throw new NotFoundException('Operation geofence not found');
    }

    await this.validateOperationAccess(geofence.operationId);

    if (data.name !== undefined) geofence.name = data.name;
    if (data.type !== undefined) geofence.type = data.type;

    if (data.status !== undefined) {
      geofence.status = data.status;
    } else if (
      geofence.status === OperationGeofenceStatus.PENDING &&
      geofence.name &&
      geofence.type
    ) {
      geofence.status = OperationGeofenceStatus.ACTIVE;
    }

    return this.repo.save(geofence);
  }

  private async validateOperationAccess(operationId: number): Promise<void> {
    const operation = await this.opRepo.findOne({ where: { id: operationId } });
    if (!operation) {
      throw new NotFoundException('Operation not found');
    }

    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || operation.tenantId !== tenantId) {
        throw new ForbiddenException('Not allowed');
      }
    }
  }
}
