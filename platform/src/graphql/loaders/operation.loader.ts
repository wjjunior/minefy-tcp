import { Injectable, Logger, Scope } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import * as DataLoader from 'dataloader';
import { Operation } from '../../entities/operation.entity';

/**
 * DataLoader for Operation entity
 * Batches and caches operation lookups within a single request
 */
@Injectable({ scope: Scope.REQUEST })
export class OperationLoader {
  private readonly logger = new Logger(OperationLoader.name);

  public readonly loader: DataLoader<number, Operation | null>;

  constructor(
    @InjectRepository(Operation)
    private readonly operationRepo: Repository<Operation>,
  ) {
    this.loader = new DataLoader<number, Operation | null>(
      async (ids: readonly number[]) => {
        this.logger.debug(`Loading operations batch: [${ids.join(', ')}]`);
        
        const operations = await this.operationRepo.find({
          where: { id: In([...ids]) },
        });

        this.logger.debug(`Fetched ${operations.length} operations from database`);

        // Map results back to the order of IDs requested
        const operationMap = new Map(operations.map(op => [op.id, op]));
        const results = ids.map(id => operationMap.get(id) || null);
        
        return results;
      },
      {
        // Disable caching in non-production environments for easier debugging
        cache: process.env.NODE_ENV === 'production',
      },
    );
  }

  /**
   * Load a single operation by ID
   */
  async load(id: number): Promise<Operation | null> {
    return this.loader.load(id);
  }

  /**
   * Load multiple operations by IDs
   */
  async loadMany(ids: number[]): Promise<(Operation | Error | null)[]> {
    return this.loader.loadMany(ids);
  }
}
