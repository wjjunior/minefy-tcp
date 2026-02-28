import { Injectable, Logger, Scope } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import * as DataLoader from 'dataloader';
import { Tenant } from '../../entities/tenant.entity';

/**
 * DataLoader for Tenant entity
 * Batches and caches tenant lookups within a single request
 */
@Injectable({ scope: Scope.REQUEST })
export class TenantLoader {
  private readonly logger = new Logger(TenantLoader.name);

  public readonly loader: DataLoader<number, Tenant | null>;

  constructor(
    @InjectRepository(Tenant)
    private readonly tenantRepo: Repository<Tenant>,
  ) {
    this.loader = new DataLoader<number, Tenant | null>(
      async (ids: readonly number[]) => {
        this.logger.debug(`Loading tenants batch: [${ids.join(', ')}]`);
        
        const tenants = await this.tenantRepo.find({
          where: { id: In([...ids]) },
        });

        this.logger.debug(`Fetched ${tenants.length} tenants from database`);

        const tenantMap = new Map(tenants.map(t => [t.id, t]));
        return ids.map(id => tenantMap.get(id) || null);
      },
      {
        cache: process.env.NODE_ENV === 'production',
      },
    );
  }

  async load(id: number): Promise<Tenant | null> {
    return this.loader.load(id);
  }

  async loadMany(ids: number[]): Promise<(Tenant | Error | null)[]> {
    return this.loader.loadMany(ids);
  }
}
