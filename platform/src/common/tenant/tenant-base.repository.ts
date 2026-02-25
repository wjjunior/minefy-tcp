import {
  Repository,
  FindManyOptions,
  FindOneOptions,
  FindOptionsWhere,
  SelectQueryBuilder,
  ObjectLiteral,
  QueryRunner,
} from 'typeorm';
import { TenantContext } from './tenant.context';

/**
 * Base repository that automatically applies tenant_id filtering.
 * Super admins bypass the filter.
 *
 * Usage: extend this instead of Repository<T> for tenant-scoped entities.
 */
export class TenantBaseRepository<T extends ObjectLiteral> extends Repository<T> {
  private applyTenantFilter<O extends FindManyOptions<T> | FindOneOptions<T>>(options?: O): O {
    if (TenantContext.isSuperAdmin()) {
      return options ?? ({} as O);
    }

    const tenantId = TenantContext.getTenantId();
    if (tenantId == null) {
      return options ?? ({} as O);
    }

    const opts = options ?? ({} as O);
    const tenantFilter = { tenantId } as unknown as FindOptionsWhere<T>;

    if (Array.isArray(opts.where)) {
      opts.where = (opts.where as FindOptionsWhere<T>[]).map(
        (w) => ({ ...w, ...tenantFilter }),
      );
    } else {
      opts.where = { ...(opts.where as FindOptionsWhere<T>), ...tenantFilter };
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
      if (tenantId != null && alias) {
        qb.andWhere(`${alias}.tenant_id = :tenantId`, { tenantId });
      }
    }

    return qb;
  }
}
