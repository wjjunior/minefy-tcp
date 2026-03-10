import {
  Repository,
  FindManyOptions,
  FindOneOptions,
  FindOptionsWhere,
  SelectQueryBuilder,
  ObjectLiteral,
  QueryRunner,
} from 'typeorm';
import { ForbiddenException, Logger } from '@nestjs/common';
import { TenantContext } from './tenant.context';

/**
 * Base repository that automatically applies tenant_id filtering.
 * Super admins bypass the filter.
 *
 * Usage: extend this instead of Repository<T> for tenant-scoped entities.
 */
export class TenantBaseRepository<T extends ObjectLiteral> extends Repository<T> {
  private readonly logger = new Logger(TenantBaseRepository.name);

  private applyTenantFilter(options?: FindManyOptions<T> | FindOneOptions<T>): FindManyOptions<T> | FindOneOptions<T> {
    if (TenantContext.isSuperAdmin()) {
      return options ?? {};
    }

    const tenantId = TenantContext.getTenantId();
    if (tenantId == null) {
      this.logger.warn('Tenant context missing for non-super_admin user — denying access');
      throw new ForbiddenException('Tenant context is required');
    }

    const opts: FindManyOptions<T> | FindOneOptions<T> = options ?? {};
    
    const whereClause = opts.where;
    if (Array.isArray(whereClause)) {
      opts.where = whereClause.map((w) => ({
        ...w,
        tenantId,
      })) as unknown as FindOptionsWhere<T>[];
    } else {
      opts.where = {
        ...(whereClause || {}),
        tenantId,
      } as unknown as FindOptionsWhere<T>;
    }

    return opts;
  }

  override find(options?: FindManyOptions<T>): Promise<T[]> {
    return super.find(this.applyTenantFilter(options));
  }

  override findOne(options: FindOneOptions<T>): Promise<T | null> {
    return super.findOne(this.applyTenantFilter(options));
  }

  override findAndCount(options?: FindManyOptions<T>): Promise<[T[], number]> {
    return super.findAndCount(this.applyTenantFilter(options));
  }

  override createQueryBuilder(
    alias?: string,
    queryRunner?: QueryRunner,
  ): SelectQueryBuilder<T> {
    const qb = super.createQueryBuilder(alias, queryRunner);

    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId == null) {
        this.logger.warn('Tenant context missing for non-super_admin user in query builder — denying access');
        throw new ForbiddenException('Tenant context is required');
      }
      if (alias) {
        qb.andWhere(`${alias}.tenant_id = :tenantId`, { tenantId });
      }
    }

    return qb;
  }
}
