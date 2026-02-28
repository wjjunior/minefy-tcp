import { Injectable, Logger, Scope } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import * as DataLoader from 'dataloader';
import { Vehicle } from '../../entities/vehicle.entity';

/**
 * DataLoader for Vehicle entity
 * Batches and caches vehicle lookups within a single request
 */
@Injectable({ scope: Scope.REQUEST })
export class VehicleLoader {
  private readonly logger = new Logger(VehicleLoader.name);

  public readonly byId: DataLoader<number, Vehicle | null>;
  public readonly byOperationId: DataLoader<number, Vehicle[]>;
  public readonly byCurrentDeviceId: DataLoader<number, Vehicle | null>;

  constructor(
    @InjectRepository(Vehicle)
    private readonly vehicleRepo: Repository<Vehicle>,
  ) {
    // Loader for fetching vehicles by their ID
    this.byId = new DataLoader<number, Vehicle | null>(
      async (ids: readonly number[]) => {
        this.logger.debug(`Loading vehicles by ID batch: [${ids.join(', ')}]`);
        
        const vehicles = await this.vehicleRepo.find({
          where: { id: In([...ids]) },
        });

        this.logger.debug(`Fetched ${vehicles.length} vehicles from database`);

        const vehicleMap = new Map(vehicles.map(v => [v.id, v]));
        return ids.map(id => vehicleMap.get(id) || null);
      },
      {
        cache: process.env.NODE_ENV === 'production',
      },
    );

    // Loader for fetching vehicles by operation ID (1:N relationship)
    this.byOperationId = new DataLoader<number, Vehicle[]>(
      async (operationIds: readonly number[]) => {
        this.logger.debug(`Loading vehicles by operation batch: [${operationIds.join(', ')}]`);
        
        const vehicles = await this.vehicleRepo.find({
          where: { operationId: In([...operationIds]) },
        });

        this.logger.debug(`Fetched ${vehicles.length} vehicles for ${operationIds.length} operations`);

        // Group vehicles by operationId
        const grouped = new Map<number, Vehicle[]>();
        for (const vehicle of vehicles) {
          if (!grouped.has(vehicle.operationId)) {
            grouped.set(vehicle.operationId, []);
          }
          grouped.get(vehicle.operationId)!.push(vehicle);
        }

        return operationIds.map(id => grouped.get(id) || []);
      },
      {
        cache: process.env.NODE_ENV === 'production',
      },
    );

    // Loader for fetching vehicles by current device ID
    this.byCurrentDeviceId = new DataLoader<number, Vehicle | null>(
      async (deviceIds: readonly number[]) => {
        this.logger.debug(`Loading vehicles by device ID batch: [${deviceIds.join(', ')}]`);
        
        const vehicles = await this.vehicleRepo.find({
          where: { currentDeviceId: In([...deviceIds]) },
        });

        this.logger.debug(`Fetched ${vehicles.length} vehicles from database`);

        const vehicleMap = new Map(vehicles.map(v => [v.currentDeviceId, v]));
        return deviceIds.map(id => vehicleMap.get(id) || null);
      },
      {
        cache: process.env.NODE_ENV === 'production',
      },
    );
  }

  async load(id: number): Promise<Vehicle | null> {
    return this.byId.load(id);
  }

  async loadByOperationId(operationId: number): Promise<Vehicle[]> {
    return this.byOperationId.load(operationId);
  }

  async loadByCurrentDeviceId(deviceId: number): Promise<Vehicle | null> {
    return this.byCurrentDeviceId.load(deviceId);
  }
}
