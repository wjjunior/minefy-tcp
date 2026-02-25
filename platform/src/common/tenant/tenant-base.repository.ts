import {
  Repository,
  FindManyOptions,
  FindOneOptions,
  SelectQueryBuilder,
  ObjectLiteral,
} from 'typeorm';
import { TenantContext } from './tenant.context';

/**
 * Base repository that automatically applies tenant_id filtering.
 * Super admins bypass the filter.
 *
 * Usage: extend this instead of Repository<T> for tenant-scoped entities.
 */
export class TenantBaseRepository<T extends ObjectLiteral> extends Repository<T> {
  private applyTenantFilter<O extends { where?: any }>(options?: O): O {
    if (TenantContext.isSuperAdmin()) {
      return options ?? ({} as O);
    }

    const tenantId = TenantContext.getTenantId();
    if (tenantId == null) {
      return options ?? ({} as O);
    }

    const opts = options ?? ({} as O);

    if (Array.isArray(opts.where)) {
      opts.where = opts.where.map((w: any) => ({ ...w, tenantId }));
    } else {
      opts.where = { ...(opts.where || {}), tenantId };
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
    queryRunner?: any,
  ): SelectQueryBuilder<T> {
    const qb = super.createQueryBuilder(alias, queryRunner);

    if (!TenantContext.isSuperAdmin()) {
      const tenantId = TenantContext.getTenantId();
      if (tenantId != null && alias) {
        qb.andWhere(`${alias}.tenant_id = :tenantId`, { tenantId });
      }
    }

    return qb;
  }
}
