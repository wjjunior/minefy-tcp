import { Injectable, Logger, Scope } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import * as DataLoader from 'dataloader';
import { Device } from '../../entities/device.entity';

/**
 * DataLoader for Device entity
 * Batches and caches device lookups within a single request
 */
@Injectable({ scope: Scope.REQUEST })
export class DeviceLoader {
  private readonly logger = new Logger(DeviceLoader.name);

  public readonly byId: DataLoader<number, Device | null>;
  public readonly byTenantId: DataLoader<number, Device[]>;

  constructor(
    @InjectRepository(Device)
    private readonly deviceRepo: Repository<Device>,
  ) {
    // Loader for fetching devices by their ID
    this.byId = new DataLoader<number, Device | null>(
      async (ids: readonly number[]) => {
        this.logger.debug(`Loading devices by ID batch: [${ids.join(', ')}]`);
        
        const devices = await this.deviceRepo.find({
          where: { id: In([...ids]) },
        });

        this.logger.debug(`Fetched ${devices.length} devices from database`);

        const deviceMap = new Map(devices.map(d => [d.id, d]));
        return ids.map(id => deviceMap.get(id) || null);
      },
      {
        cache: process.env.NODE_ENV === 'production',
      },
    );

    // Loader for fetching devices by tenant ID (1:N relationship)
    this.byTenantId = new DataLoader<number, Device[]>(
      async (tenantIds: readonly number[]) => {
        this.logger.debug(`Loading devices by tenant batch: [${tenantIds.join(', ')}]`);
        
        const devices = await this.deviceRepo.find({
          where: { tenantId: In([...tenantIds]) },
        });

        this.logger.debug(`Fetched ${devices.length} devices for ${tenantIds.length} tenants`);

        // Group devices by tenantId
        const grouped = new Map<number, Device[]>();
        for (const device of devices) {
          if (device.tenantId === null) continue;
          if (!grouped.has(device.tenantId)) {
            grouped.set(device.tenantId, []);
          }
          grouped.get(device.tenantId)!.push(device);
        }

        return tenantIds.map(id => grouped.get(id) || []);
      },
      {
        cache: process.env.NODE_ENV === 'production',
      },
    );
  }

  async load(id: number): Promise<Device | null> {
    return this.byId.load(id);
  }

  async loadByTenantId(tenantId: number): Promise<Device[]> {
    return this.byTenantId.load(tenantId);
  }
}
