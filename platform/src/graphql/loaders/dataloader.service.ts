import * as DataLoader from 'dataloader';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Vehicle } from '../../entities/vehicle.entity';
import { Telemetry } from '../../entities/telemetry.entity';
import { Tenant } from '../../entities/tenant.entity';

/**
 * DataLoader Service for GraphQL N+1 query optimization
 */
@Injectable()
export class DataloaderService {
  constructor(
    @InjectRepository(Vehicle) private readonly vehicleRepo: Repository<Vehicle>,
    @InjectRepository(Telemetry) private readonly telemetryRepo: Repository<Telemetry>,
    @InjectRepository(Tenant) private readonly tenantRepo: Repository<Tenant>,
  ) {}

  /**
   * Create a new DataLoader context for a single request
   */
  createLoaders() {
    return {
      // Load vehicles by device ID (currentDeviceId)
      vehicleByDeviceId: new DataLoader<number, Vehicle | null>(async (deviceIds) => {
        const vehicles = await this.vehicleRepo.find({
          where: { currentDeviceId: In(deviceIds as number[]) },
          select: ['id', 'plate', 'model', 'year', 'type', 'status', 'currentDeviceId'],
        });
        
        const vehicleMap = new Map<number, Vehicle>();
        vehicles.forEach(vehicle => {
          if (vehicle.currentDeviceId) {
            vehicleMap.set(vehicle.currentDeviceId, vehicle);
          }
        });
        
        return deviceIds.map(id => vehicleMap.get(id as number) || null);
      }),

      // Load latest telemetry by device ID
      latestTelemetryByDeviceId: new DataLoader<number, Telemetry | null>(async (deviceIds) => {
        // Use a subquery to get the latest telemetry for each device
        const telemetries = await this.telemetryRepo
          .createQueryBuilder('t1')
          .where(qb => {
            const subQuery = qb
              .subQuery()
              .select('MAX(t2.recorded_at)')
              .from(Telemetry, 't2')
              .where('t2.device_id = t1.device_id')
              .getQuery();
            return `t1.recorded_at = ${subQuery}`;
          })
          .andWhere('t1.device_id IN (:...deviceIds)', { deviceIds })
          .getMany();

        const telemetryMap = new Map<number, Telemetry>();
        telemetries.forEach(telemetry => {
          telemetryMap.set(telemetry.deviceId, telemetry);
        });

        return deviceIds.map(id => telemetryMap.get(id as number) || null);
      }),

      // Load tenants by ID
      tenantById: new DataLoader<number, Tenant | null>(async (tenantIds) => {
        const tenants = await this.tenantRepo.find({
          where: { id: In(tenantIds as number[]) },
          select: ['id', 'name', 'cnpj', 'email'],
        });

        const tenantMap = new Map<number, Tenant>();
        tenants.forEach(tenant => {
          tenantMap.set(tenant.id, tenant);
        });

        return tenantIds.map(id => tenantMap.get(id as number) || null);
      }),
    };
  }
}

/**
 * Type for the DataLoader context
 */
export type DataloaderContext = ReturnType<DataloaderService['createLoaders']>;
