import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  AlertRule,
  AlertRuleType,
  AlertVehicleScope,
  AlertRuleStatus,
} from '../entities/alert-rule.entity';
import { Operation } from '../entities/operation.entity';
import { Geofence } from '../entities/geofence.entity';
import { Vehicle } from '../entities/vehicle.entity';
import { TenantContext } from '../common/tenant/tenant.context';
import { CreateAlertRuleDto } from './dto/create-alert-rule.dto';
import { UpdateAlertRuleDto } from './dto/update-alert-rule.dto';

@Injectable()
export class AlertRulesService {
  constructor(
    @InjectRepository(AlertRule)
    private readonly alertRuleRepo: Repository<AlertRule>,
    @InjectRepository(Operation)
    private readonly opRepo: Repository<Operation>,
    @InjectRepository(Geofence)
    private readonly geofenceRepo: Repository<Geofence>,
    @InjectRepository(Vehicle)
    private readonly vehicleRepo: Repository<Vehicle>,
  ) {}

  /**
   * Create a new alert rule
   */
  async create(dto: CreateAlertRuleDto): Promise<AlertRule> {
    // Validate operation exists
    const operation = await this.opRepo.findOne({
      where: { id: dto.operationId },
    });
    if (!operation) {
      throw new NotFoundException('Operation not found');
    }

    // Multi-tenant check
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null || operation.tenantId !== tenantId) {
        throw new ForbiddenException('Not allowed');
      }
    }

    // Validate channels not empty
    if (!dto.channels || dto.channels.length === 0) {
      throw new BadRequestException('At least one notification channel is required');
    }

    // Validate cooldownMin >= 0
    if (dto.cooldownMin < 0) {
      throw new BadRequestException('Cooldown must be >= 0 minutes');
    }

    // Validate geofence exists if type is GEOFENCE
    if (dto.type === AlertRuleType.GEOFENCE) {
      const geofenceId = dto.params?.geofenceId as number | undefined;
      if (geofenceId) {
        const geofence = await this.geofenceRepo.findOne({
          where: { id: geofenceId, operationId: dto.operationId },
        });
        if (!geofence) {
          throw new BadRequestException('Geofence not found for this operation');
        }
      }
    }

    // Validate vehicles exist if scope is SPECIFIC
    if (dto.vehicleScope === AlertVehicleScope.SPECIFIC && dto.vehicleIds?.length) {
      const vehicles = await this.vehicleRepo.findByIds(dto.vehicleIds);
      if (vehicles.length !== dto.vehicleIds.length) {
        throw new BadRequestException('One or more vehicles not found');
      }
    }

    const alertRule = this.alertRuleRepo.create();
    alertRule.operationId = dto.operationId;
    alertRule.type = dto.type;
    alertRule.params = dto.params;
    alertRule.vehicleScope = dto.vehicleScope;
    alertRule.vehicleIds = dto.vehicleIds ?? null;
    alertRule.channels = dto.channels;
    alertRule.activeHours = dto.activeHours ?? null;
    alertRule.cooldownMin = dto.cooldownMin;
    alertRule.status = dto.status ?? AlertRuleStatus.ACTIVE;

    try {
      return await this.alertRuleRepo.save(alertRule);
    } catch (err) {
      throw new BadRequestException('Failed to create alert rule');
    }
  }

  /**
   * Find alert rules with filter and pagination
   */
  async findAll(
    filter?: { operationId?: number; type?: AlertRuleType; status?: AlertRuleStatus },
    pagination?: { page?: number; limit?: number },
  ): Promise<{ items: AlertRule[]; total: number; page: number; limit: number; hasMore: boolean }> {
    const page = pagination?.page ?? 1;
    const limit = pagination?.limit ?? 20;
    const skip = (page - 1) * limit;

    const qb = this.alertRuleRepo.createQueryBuilder('alertRule')
      .leftJoinAndSelect('alertRule.operation', 'operation');

    // Multi-tenant check
    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      qb.andWhere('operation.tenant_id = :tenantId', { tenantId });
    }

    // Apply filters
    if (filter?.operationId) {
      qb.andWhere('alertRule.operation_id = :operationId', { operationId: filter.operationId });
    }
    if (filter?.type) {
      qb.andWhere('alertRule.type = :type', { type: filter.type });
    }
    if (filter?.status) {
      qb.andWhere('alertRule.status = :status', { status: filter.status });
    }

    qb.orderBy('alertRule.created_at', 'DESC')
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
   * Find a single alert rule by ID
   */
  async findOne(id: number): Promise<AlertRule> {
    const alertRule = await this.alertRuleRepo.findOne({
      where: { id },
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

    return alertRule;
  }

  /**
   * Update an alert rule
   */
  async update(id: number, dto: UpdateAlertRuleDto): Promise<AlertRule> {
    const alertRule = await this.alertRuleRepo.findOne({
      where: { id },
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

    // Validate channels if provided
    if (dto.channels !== undefined && dto.channels.length === 0) {
      throw new BadRequestException('At least one notification channel is required');
    }

    // Validate cooldownMin if provided
    if (dto.cooldownMin !== undefined && dto.cooldownMin < 0) {
      throw new BadRequestException('Cooldown must be >= 0 minutes');
    }

    // Validate geofence if type changes to GEOFENCE
    const newType = dto.type ?? alertRule.type;
    const newParams = dto.params ?? alertRule.params;
    if (newType === AlertRuleType.GEOFENCE) {
      const geofenceId = newParams?.geofenceId as number | undefined;
      if (geofenceId) {
        const geofence = await this.geofenceRepo.findOne({
          where: { id: geofenceId, operationId: alertRule.operationId },
        });
        if (!geofence) {
          throw new BadRequestException('Geofence not found for this operation');
        }
      }
    }

    // Validate vehicles if scope changes to SPECIFIC
    const newScope = dto.vehicleScope ?? alertRule.vehicleScope;
    const newVehicleIds = dto.vehicleIds ?? alertRule.vehicleIds;
    if (newScope === AlertVehicleScope.SPECIFIC && newVehicleIds?.length) {
      const vehicles = await this.vehicleRepo.findByIds(newVehicleIds);
      if (vehicles.length !== newVehicleIds.length) {
        throw new BadRequestException('One or more vehicles not found');
      }
    }

    Object.assign(alertRule, dto);
    return this.alertRuleRepo.save(alertRule);
  }

  /**
   * Soft delete an alert rule (set status to INACTIVE)
   */
  async remove(id: number): Promise<boolean> {
    const alertRule = await this.alertRuleRepo.findOne({
      where: { id },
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

    alertRule.status = AlertRuleStatus.INACTIVE;
    await this.alertRuleRepo.save(alertRule);
    return true;
  }

  /**
   * Toggle alert rule active/inactive
   */
  async toggle(id: number, active: boolean): Promise<AlertRule> {
    const alertRule = await this.alertRuleRepo.findOne({
      where: { id },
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

    alertRule.status = active ? AlertRuleStatus.ACTIVE : AlertRuleStatus.INACTIVE;
    return this.alertRuleRepo.save(alertRule);
  }
}
