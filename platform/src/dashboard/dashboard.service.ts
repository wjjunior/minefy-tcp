import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import Redis from 'ioredis';
import type {
  FleetOverview,
  VehicleStatusCount,
  DeviceStatusCount,
  AlertStatusCount,
} from './types/fleet-overview.types';

/**
 * Dashboard Service - Calcula KPIs agregados para o dashboard de frota
 *
 * - Consultas otimizadas via SQL direto (DataSource.query)
 * - Cache Redis com TTL 30s para otimizar
 * - Multi-tenant: filtra apenas veículos da operação
 */
@Injectable()
export class DashboardService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DashboardService.name);
  private redis!: Redis;
  private readonly CACHE_TTL = 30; // 30 segundos
  private readonly CACHE_PREFIX = 'fleet-overview';
  private readonly ONLINE_THRESHOLD_MINUTES = 5;

  constructor(
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
  ) {}

  async onModuleInit() {
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = this.configService.get<number>('REDIS_PORT', 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD');

    this.redis = new Redis({ host, port, password });
    this.redis.on('error', (err) => {
      this.logger.error('Redis connection error:', err);
    });

    this.logger.log('DashboardService initialized with Redis cache');
  }

  async onModuleDestroy() {
    if (this.redis) {
      await this.redis.quit();
    }
  }

  /**
   * Retorna os KPIs da frota para uma operação
   * Usa cache Redis com TTL 30s
   */
  async getFleetOverview(operationId: number): Promise<FleetOverview> {
    const cacheKey = `${this.CACHE_PREFIX}:${operationId}`;

    // Tentar buscar do cache
    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        this.logger.debug(`Cache hit for fleet overview: operation ${operationId}`);
        return JSON.parse(cached);
      }
    } catch (error) {
      this.logger.warn('Redis cache read error, proceeding without cache:', error);
    }

    // Calcular KPIs
    const overview = await this.calculateFleetOverview(operationId);

    // Armazenar no cache
    try {
      await this.redis.setex(cacheKey, this.CACHE_TTL, JSON.stringify(overview));
    } catch (error) {
      this.logger.warn('Redis cache write error:', error);
    }

    return overview;
  }

  /**
   * Calcula todos os KPIs em consultas otimizadas
   */
  private async calculateFleetOverview(operationId: number): Promise<FleetOverview> {
    const [
      vehicleData,
      deviceData,
      alertData,
      activeGeofences,
      mileageData,
      speedData,
    ] = await Promise.all([
      this.getVehicleData(operationId),
      this.getDeviceData(operationId),
      this.getAlertData(operationId),
      this.getActiveGeofences(operationId),
      this.getTotalKmToday(operationId),
      this.getAverageSpeed(operationId),
    ]);

    return {
      totalVehicles: vehicleData.total,
      vehiclesOnline: vehicleData.online,
      vehiclesOffline: vehicleData.total - vehicleData.online,
      vehiclesByStatus: vehicleData.byStatus,
      totalDevices: deviceData.total,
      devicesOnline: deviceData.online,
      devicesOffline: deviceData.total - deviceData.online,
      devicesByStatus: deviceData.byStatus,
      activeAlerts: alertData.active,
      alertsByStatus: alertData.byStatus,
      activeGeofences,
      totalKmToday: mileageData,
      averageSpeed: speedData,
    };
  }

  /**
   * Dados de veículos: total, online, e contagem por status
   */
  private async getVehicleData(operationId: number): Promise<{
    total: number;
    online: number;
    byStatus: VehicleStatusCount;
  }> {
    const query = `
      SELECT
        COUNT(v.id) AS total,
        COUNT(CASE
          WHEN d.last_seen >= NOW() - make_interval(mins => $2) THEN 1
        END) AS online,
        COUNT(CASE WHEN v.status = 'active' THEN 1 END) AS status_active,
        COUNT(CASE WHEN v.status = 'maintenance' THEN 1 END) AS status_maintenance,
        COUNT(CASE WHEN v.status = 'inactive' THEN 1 END) AS status_inactive
      FROM vehicles v
      LEFT JOIN devices d ON d.id = v.current_device_id
      WHERE v.operation_id = $1
    `;

    const result = await this.dataSource.query(query, [
      operationId,
      this.ONLINE_THRESHOLD_MINUTES,
    ]);
    const row = result[0] ?? {};
    return {
      total: parseInt(row.total ?? '0', 10),
      online: parseInt(row.online ?? '0', 10),
      byStatus: {
        active: parseInt(row.status_active ?? '0', 10),
        maintenance: parseInt(row.status_maintenance ?? '0', 10),
        inactive: parseInt(row.status_inactive ?? '0', 10),
      },
    };
  }

  /**
   * Dados de devices: total, online, e contagem por registration_status
   */
  private async getDeviceData(operationId: number): Promise<{
    total: number;
    online: number;
    byStatus: DeviceStatusCount;
  }> {
    const query = `
      SELECT
        COUNT(d.id) AS total,
        COUNT(CASE
          WHEN d.last_seen >= NOW() - make_interval(mins => $2) THEN 1
        END) AS online,
        COUNT(CASE WHEN d.registration_status = 'pending' THEN 1 END) AS status_pending,
        COUNT(CASE WHEN d.registration_status = 'active' THEN 1 END) AS status_active,
        COUNT(CASE WHEN d.registration_status = 'suspended' THEN 1 END) AS status_suspended,
        COUNT(CASE WHEN d.registration_status = 'decommissioned' THEN 1 END) AS status_decommissioned
      FROM devices d
      INNER JOIN vehicles v ON v.current_device_id = d.id
      WHERE v.operation_id = $1
    `;

    const result = await this.dataSource.query(query, [
      operationId,
      this.ONLINE_THRESHOLD_MINUTES,
    ]);
    const row = result[0] ?? {};
    return {
      total: parseInt(row.total ?? '0', 10),
      online: parseInt(row.online ?? '0', 10),
      byStatus: {
        pending: parseInt(row.status_pending ?? '0', 10),
        active: parseInt(row.status_active ?? '0', 10),
        suspended: parseInt(row.status_suspended ?? '0', 10),
        decommissioned: parseInt(row.status_decommissioned ?? '0', 10),
      },
    };
  }

  /**
   * Dados de alertas: ativos (status=new) e contagem por status
   */
  private async getAlertData(operationId: number): Promise<{
    active: number;
    byStatus: AlertStatusCount;
  }> {
    const query = `
      SELECT
        COUNT(CASE WHEN ae.status = 'new' THEN 1 END) AS status_new,
        COUNT(CASE WHEN ae.status = 'seen' THEN 1 END) AS status_seen,
        COUNT(CASE WHEN ae.status = 'acknowledged' THEN 1 END) AS status_acknowledged,
        COUNT(CASE WHEN ae.status = 'resolved' THEN 1 END) AS status_resolved
      FROM alert_events ae
      INNER JOIN vehicles v ON v.id = ae.vehicle_id
      WHERE v.operation_id = $1
    `;

    const result = await this.dataSource.query(query, [operationId]);
    const row = result[0] ?? {};
    const statusNew = parseInt(row.status_new ?? '0', 10);
    const statusSeen = parseInt(row.status_seen ?? '0', 10);
    const statusAcknowledged = parseInt(row.status_acknowledged ?? '0', 10);
    return {
      active: statusNew,
      byStatus: {
        newCount: statusNew,
        seen: statusSeen,
        acknowledged: statusAcknowledged,
        resolved: parseInt(row.status_resolved ?? '0', 10),
      },
    };
  }

  /**
   * Conta geocercas ativas na operação
   */
  private async getActiveGeofences(operationId: number): Promise<number> {
    const query = `
      SELECT COUNT(g.id) AS count
      FROM geofences g
      WHERE g.operation_id = $1
        AND g.status = 'active'
    `;

    const result = await this.dataSource.query(query, [operationId]);
    return parseInt(result[0]?.count ?? '0', 10);
  }

  /**
   * Soma de mileage delta de hoje para veículos da operação
   * Calcula a diferença entre o maior e menor mileage do dia por device
   */
  private async getTotalKmToday(operationId: number): Promise<number> {
    const query = `
      SELECT COALESCE(SUM(device_km), 0) AS total_km
      FROM (
        SELECT
          t.device_id,
          MAX(t.mileage) - MIN(t.mileage) AS device_km
        FROM telemetry t
        INNER JOIN vehicles v ON v.current_device_id = t.device_id
        WHERE v.operation_id = $1
          AND t.recorded_at >= CURRENT_DATE
          AND t.mileage IS NOT NULL
        GROUP BY t.device_id
      ) sub
    `;

    const result = await this.dataSource.query(query, [operationId]);
    return parseFloat(result[0]?.total_km ?? '0');
  }

  /**
   * Média de velocidade das últimas telemetrias (uma por device)
   * Pega a telemetria mais recente de cada device da operação
   */
  private async getAverageSpeed(operationId: number): Promise<number | null> {
    const query = `
      SELECT AVG(latest.speed) AS avg_speed
      FROM (
        SELECT DISTINCT ON (t.device_id) t.speed
        FROM telemetry t
        INNER JOIN vehicles v ON v.current_device_id = t.device_id
        WHERE v.operation_id = $1
          AND t.speed IS NOT NULL
        ORDER BY t.device_id, t.recorded_at DESC
      ) latest
    `;

    const result = await this.dataSource.query(query, [operationId]);
    const avg = result[0]?.avg_speed;
    if (avg == null) return null;
    return parseFloat(parseFloat(avg).toFixed(2));
  }
}
