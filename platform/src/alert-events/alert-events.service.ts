import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Between } from 'typeorm';
import { AlertEvent, AlertEventStatus } from '../entities/alert-event.entity';
import { AlertRule } from '../entities/alert-rule.entity';
import { Operation } from '../entities/operation.entity';
import { TenantContext } from '../common/tenant/tenant.context';

export interface AlertEventFilterDto {
  operationId?: number;
  vehicleId?: number;
  alertRuleId?: number;
  status?: AlertEventStatus;
  fromDate?: Date;
  toDate?: Date;
}

export interface AlertEventPaginationDto {
  page?: number;
  limit?: number;
}

export interface AcknowledgeAlertEventDto {
  id: string;
  userId: number;
  note?: string;
}

export interface ResolveAlertEventDto {
  id: string;
  userId: number;
  note?: string;
}

export interface BulkAcknowledgeAlertEventsDto {
  ids: string[];
  userId: number;
  note?: string;
}

@Injectable()
export class AlertEventsService {
  constructor(
    @InjectRepository(AlertEvent)
    private readonly alertEventRepo: Repository<AlertEvent>,
    @InjectRepository(AlertRule)
    private readonly alertRuleRepo: Repository<AlertRule>,
    @InjectRepository(Operation)
    private readonly operationRepo: Repository<Operation>,
  ) {}

  /**
   * Find alert events with filter and pagination
   */
  async findAll(
    filter?: AlertEventFilterDto,
    pagination?: AlertEventPaginationDto,
  ): Promise<{ items: AlertEvent[]; total: number; page: number; limit: number; hasMore: boolean }> {
    const page = pagination?.page ?? 1;
    const limit = pagination?.limit ?? 50;
    const skip = (page - 1) * limit;

    const qb = this.alertEventRepo.createQueryBuilder('alertEvent')
      .leftJoinAndSelect('alertEvent.alertRule', 'alertRule')
      .leftJoinAndSelect('alertRule.operation', 'operation')
      .leftJoinAndSelect('alertEvent.vehicle', 'vehicle')
      .leftJoinAndSelect('alertEvent.device', 'device')
      .leftJoinAndSelect('alertEvent.resolvedByUser', 'resolvedByUser');

    // Multi-tenant check
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      qb.andWhere('operation.tenant_id = :tenantId', { tenantId });
    }

    // Apply filters
    if (filter?.operationId) {
      qb.andWhere('alertRule.operation_id = :operationId', { operationId: filter.operationId });
    }
    if (filter?.vehicleId) {
      qb.andWhere('alertEvent.vehicle_id = :vehicleId', { vehicleId: filter.vehicleId });
    }
    if (filter?.alertRuleId) {
      qb.andWhere('alertEvent.alert_rule_id = :alertRuleId', { alertRuleId: filter.alertRuleId });
    }
    if (filter?.status) {
      qb.andWhere('alertEvent.status = :status', { status: filter.status });
    }
    if (filter?.fromDate && filter?.toDate) {
      qb.andWhere('alertEvent.triggered_at BETWEEN :fromDate AND :toDate', {
        fromDate: filter.fromDate,
        toDate: filter.toDate,
      });
    } else if (filter?.fromDate) {
      qb.andWhere('alertEvent.triggered_at >= :fromDate', { fromDate: filter.fromDate });
    } else if (filter?.toDate) {
      qb.andWhere('alertEvent.triggered_at <= :toDate', { toDate: filter.toDate });
    }

    qb.orderBy('alertEvent.triggered_at', 'DESC')
      .skip(skip)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  /**
   * Find a single alert event by ID
   */
  async findOne(id: string): Promise<AlertEvent> {
    const alertEvent = await this.alertEventRepo.findOne({
      where: { id },
      relations: ['alertRule', 'alertRule.operation', 'vehicle', 'device', 'resolvedByUser'],
    });

    if (!alertEvent) {
      throw new NotFoundException('Alert event not found');
    }

    // Multi-tenant check
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || alertEvent.alertRule?.operation?.tenantId !== tenantId) {
        throw new ForbiddenException('Not allowed');
      }
    }

    return alertEvent;
  }

  /**
   * Find a single alert event by ID with all relations (for notifications)
   * Bypasses tenant check for internal service use
   */
  async findOneWithRelations(id: string): Promise<AlertEvent | null> {
    return this.alertEventRepo.findOne({
      where: { id },
      relations: ['alertRule', 'alertRule.operation', 'vehicle', 'device', 'resolvedByUser'],
    });
  }

  /**
   * Find alert events by vehicle ID
   */
  async findByVehicle(
    vehicleId: number,
    pagination?: AlertEventPaginationDto,
  ): Promise<{ items: AlertEvent[]; total: number; page: number; limit: number; hasMore: boolean }> {
    const page = pagination?.page ?? 1;
    const limit = pagination?.limit ?? 50;
    const skip = (page - 1) * limit;

    const qb = this.alertEventRepo.createQueryBuilder('alertEvent')
      .leftJoinAndSelect('alertEvent.alertRule', 'alertRule')
      .leftJoinAndSelect('alertRule.operation', 'operation')
      .leftJoinAndSelect('alertEvent.vehicle', 'vehicle')
      .leftJoinAndSelect('alertEvent.device', 'device')
      .leftJoinAndSelect('alertEvent.resolvedByUser', 'resolvedByUser')
      .where('alertEvent.vehicle_id = :vehicleId', { vehicleId });

    // Multi-tenant check
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      qb.andWhere('operation.tenant_id = :tenantId', { tenantId });
    }

    qb.orderBy('alertEvent.triggered_at', 'DESC')
      .skip(skip)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  /**
   * Find alert events by alert rule ID
   */
  async findByAlertRule(
    alertRuleId: number,
    pagination?: AlertEventPaginationDto,
  ): Promise<{ items: AlertEvent[]; total: number; page: number; limit: number; hasMore: boolean }> {
    // First verify the alert rule exists and check tenant
    const alertRule = await this.alertRuleRepo.findOne({
      where: { id: alertRuleId },
      relations: ['operation'],
    });

    if (!alertRule) {
      throw new NotFoundException('Alert rule not found');
    }

    // Multi-tenant check
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || alertRule.operation?.tenantId !== tenantId) {
        throw new ForbiddenException('Not allowed');
      }
    }

    const page = pagination?.page ?? 1;
    const limit = pagination?.limit ?? 50;
    const skip = (page - 1) * limit;

    const qb = this.alertEventRepo.createQueryBuilder('alertEvent')
      .leftJoinAndSelect('alertEvent.alertRule', 'alertRule')
      .leftJoinAndSelect('alertEvent.vehicle', 'vehicle')
      .leftJoinAndSelect('alertEvent.device', 'device')
      .leftJoinAndSelect('alertEvent.resolvedByUser', 'resolvedByUser')
      .where('alertEvent.alert_rule_id = :alertRuleId', { alertRuleId });

    qb.orderBy('alertEvent.triggered_at', 'DESC')
      .skip(skip)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
      hasMore: skip + items.length < total,
    };
  }

  /**
   * Acknowledge an alert event
   */
  async acknowledge(dto: AcknowledgeAlertEventDto): Promise<AlertEvent> {
    const alertEvent = await this.alertEventRepo.findOne({
      where: { id: dto.id },
      relations: ['alertRule', 'alertRule.operation'],
    });

    if (!alertEvent) {
      throw new NotFoundException('Alert event not found');
    }

    // Multi-tenant check
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || alertEvent.alertRule?.operation?.tenantId !== tenantId) {
        throw new ForbiddenException('Not allowed');
      }
    }

    // Can only acknowledge NEW or SEEN alerts
    if (alertEvent.status === AlertEventStatus.ACKNOWLEDGED) {
      throw new BadRequestException('Alert event is already acknowledged');
    }
    if (alertEvent.status === AlertEventStatus.RESOLVED) {
      throw new BadRequestException('Alert event is already resolved');
    }

    alertEvent.status = AlertEventStatus.ACKNOWLEDGED;
    alertEvent.resolvedBy = dto.userId;
    alertEvent.resolvedAt = new Date();
    if (dto.note) {
      alertEvent.notes = alertEvent.notes ? `${alertEvent.notes}\n${dto.note}` : dto.note;
    }

    return this.alertEventRepo.save(alertEvent);
  }

  /**
   * Resolve an alert event
   */
  async resolve(dto: ResolveAlertEventDto): Promise<AlertEvent> {
    const alertEvent = await this.alertEventRepo.findOne({
      where: { id: dto.id },
      relations: ['alertRule', 'alertRule.operation'],
    });

    if (!alertEvent) {
      throw new NotFoundException('Alert event not found');
    }

    // Multi-tenant check
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || alertEvent.alertRule?.operation?.tenantId !== tenantId) {
        throw new ForbiddenException('Not allowed');
      }
    }

    // Can resolve from any status except already resolved
    if (alertEvent.status === AlertEventStatus.RESOLVED) {
      throw new BadRequestException('Alert event is already resolved');
    }

    alertEvent.status = AlertEventStatus.RESOLVED;
    alertEvent.resolvedBy = dto.userId;
    alertEvent.resolvedAt = new Date();
    if (dto.note) {
      alertEvent.notes = alertEvent.notes ? `${alertEvent.notes}\n${dto.note}` : dto.note;
    }

    return this.alertEventRepo.save(alertEvent);
  }

  /**
   * Bulk acknowledge alert events
   */
  async bulkAcknowledge(dto: BulkAcknowledgeAlertEventsDto): Promise<AlertEvent[]> {
    const results: AlertEvent[] = [];
    const errors: string[] = [];

    for (const id of dto.ids) {
      try {
        const alertEvent = await this.acknowledge({
          id,
          userId: dto.userId,
          note: dto.note,
        });
        results.push(alertEvent);
      } catch (error) {
        errors.push(`Failed to acknowledge ${id}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    if (results.length === 0 && errors.length > 0) {
      throw new BadRequestException(`All acknowledgements failed: ${errors.join(', ')}`);
    }

    return results;
  }
}
