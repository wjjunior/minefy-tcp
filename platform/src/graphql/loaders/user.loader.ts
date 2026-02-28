import { Injectable, Logger, Scope } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import * as DataLoader from 'dataloader';
import { User } from '../../entities/user.entity';

/**
 * DataLoader for User entity
 * Batches and caches user lookups within a single request
 */
@Injectable({ scope: Scope.REQUEST })
export class UserLoader {
  private readonly logger = new Logger(UserLoader.name);

  public readonly byId: DataLoader<number, User | null>;
  public readonly byTenantId: DataLoader<number, User[]>;

  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {
    // Loader for fetching users by their ID
    this.byId = new DataLoader<number, User | null>(
      async (ids: readonly number[]) => {
        this.logger.debug(`Loading users by ID batch: [${ids.join(', ')}]`);
        
        const users = await this.userRepo.find({
          where: { id: In([...ids]) },
        });

        this.logger.debug(`Fetched ${users.length} users from database`);

        const userMap = new Map(users.map(u => [u.id, u]));
        return ids.map(id => userMap.get(id) || null);
      },
      {
        cache: process.env.NODE_ENV === 'production',
      },
    );

    // Loader for fetching users by tenant ID (1:N relationship)
    this.byTenantId = new DataLoader<number, User[]>(
      async (tenantIds: readonly number[]) => {
        this.logger.debug(`Loading users by tenant batch: [${tenantIds.join(', ')}]`);
        
        const users = await this.userRepo.find({
          where: { tenantId: In([...tenantIds]) },
        });

        this.logger.debug(`Fetched ${users.length} users for ${tenantIds.length} tenants`);

        // Group users by tenantId
        const grouped = new Map<number, User[]>();
        for (const user of users) {
          if (user.tenantId === null) continue;
          if (!grouped.has(user.tenantId)) {
            grouped.set(user.tenantId, []);
          }
          grouped.get(user.tenantId)!.push(user);
        }

        return tenantIds.map(id => grouped.get(id) || []);
      },
      {
        cache: process.env.NODE_ENV === 'production',
      },
    );
  }

  async load(id: number): Promise<User | null> {
    return this.byId.load(id);
  }

  async loadByTenantId(tenantId: number): Promise<User[]> {
    return this.byTenantId.load(tenantId);
  }
}
