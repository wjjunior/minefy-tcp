import { Injectable, Logger, Scope } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import * as DataLoader from 'dataloader';
import { Telemetry } from '../../entities/telemetry.entity';

/**
 * DataLoader for Telemetry entity
 * Batches and caches telemetry lookups within a single request
 */
@Injectable({ scope: Scope.REQUEST })
export class TelemetryLoader {
  private readonly logger = new Logger(TelemetryLoader.name);

  public readonly byId: DataLoader<string, Telemetry | null>;
  public readonly latestByDeviceId: DataLoader<number, Telemetry | null>;

  constructor(
    @InjectRepository(Telemetry)
    private readonly telemetryRepo: Repository<Telemetry>,
  ) {
    // Loader for fetching telemetry by their ID
    this.byId = new DataLoader<string, Telemetry | null>(
      async (ids: readonly string[]) => {
        this.logger.debug(`Loading telemetry by ID batch: [${ids.join(', ')}]`);
        
        const telemetries = await this.telemetryRepo.find({
          where: { id: In([...ids]) },
        });

        this.logger.debug(`Fetched ${telemetries.length} telemetry records from database`);

        const telemetryMap = new Map(telemetries.map(t => [t.id, t]));
        return ids.map(id => telemetryMap.get(id) || null);
      },
      {
        cache: process.env.NODE_ENV === 'production',
      },
    );

    // Loader for fetching latest telemetry by device ID
    // Note: This uses a custom query to get the latest telemetry for each device
    this.latestByDeviceId = new DataLoader<number, Telemetry | null>(
      async (deviceIds: readonly number[]) => {
        this.logger.debug(`Loading latest telemetry by device batch: [${deviceIds.join(', ')}]`);
        
        // Use a subquery to get the latest telemetry for each device
        const telemetries = await this.telemetryRepo
          .createQueryBuilder('t1')
          .where('t1.device_id IN (:...deviceIds)', { deviceIds: [...deviceIds] })
          .andWhere(qb => {
            const subQuery = qb.subQuery()
              .select('MAX(t2.recorded_at)')
              .from('telemetry', 't2')
              .where('t2.device_id = t1.device_id')
              .getQuery();
            return 't1.recorded_at = ' + subQuery;
          })
          .getMany();

        this.logger.debug(`Fetched ${telemetries.length} latest telemetry records for ${deviceIds.length} devices`);

        const telemetryMap = new Map(telemetries.map(t => [t.deviceId, t]));
        return deviceIds.map(id => telemetryMap.get(id) || null);
      },
      {
        cache: process.env.NODE_ENV === 'production',
      },
    );
  }

  async load(id: string): Promise<Telemetry | null> {
    return this.byId.load(id);
  }

  async loadLatestByDeviceId(deviceId: number): Promise<Telemetry | null> {
    return this.latestByDeviceId.load(deviceId);
  }
}
