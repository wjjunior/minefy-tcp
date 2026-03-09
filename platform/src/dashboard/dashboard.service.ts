import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import Redis from 'ioredis';
import { createObjectCsvStringifier } from 'csv-writer';
import type {
  FleetOverview,
  VehicleStatusCount,
  DeviceStatusCount,
  AlertStatusCount,
} from './types/fleet-overview.types';
import type {
  DashboardStats,
  DashboardFilterInput,
  VehicleStatsAggregate,
  DeviceStatsAggregate,
  TelemetryStats,
  AlertStats,
  GeofenceStats,
  ChartSeries,
  ChartDataPoint,
} from './types/dashboard-stats.types';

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
        COUNT(CASE WHEN ae.status::text = 'new' THEN 1 END) AS status_new,
        COUNT(CASE WHEN ae.status::text = 'seen' THEN 1 END) AS status_seen,
        COUNT(CASE WHEN ae.status::text = 'acknowledged' THEN 1 END) AS status_acknowledged,
        COUNT(CASE WHEN ae.status::text = 'resolved' THEN 1 END) AS status_resolved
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

  // ==========================================
  // MNY-148: Dashboard Stats com Filtros
  // ==========================================

  /**
   * Retorna estatísticas do dashboard com filtros de período e operações
   * Usa PostgreSQL GROUP BY para agregações
   */
  async getDashboardStats(filter?: DashboardFilterInput): Promise<DashboardStats> {
    const dataInicio = filter?.dataInicio ?? this.getDefaultStartDate();
    const dataFim = filter?.dataFim ?? new Date();
    const operationIds = filter?.operationIds;

    const period = `${dataInicio.toISOString()} - ${dataFim.toISOString()}`;

    const [
      vehicles,
      devices,
      telemetry,
      alerts,
      geofences,
      kmByDay,
      alertsByDay,
    ] = await Promise.all([
      this.getVehicleStatsAggregate(operationIds),
      this.getDeviceStatsAggregate(operationIds),
      this.getTelemetryStats(operationIds, dataInicio, dataFim),
      this.getAlertStats(operationIds, dataInicio, dataFim),
      this.getGeofenceStats(operationIds, dataInicio, dataFim),
      this.getKmByDaySeries(operationIds, dataInicio, dataFim),
      this.getAlertsByDaySeries(operationIds, dataInicio, dataFim),
    ]);

    return {
      vehicles,
      devices,
      telemetry,
      alerts,
      geofences,
      kmByDay,
      alertsByDay,
      lastUpdated: new Date(),
      period,
    };
  }

  /**
   * Estatísticas de veículos agregadas
   */
  private async getVehicleStatsAggregate(operationIds?: number[]): Promise<VehicleStatsAggregate> {
    let whereClause = 'WHERE 1=1';
    const params: (number | number[])[] = [];

    if (operationIds && operationIds.length > 0) {
      whereClause += ` AND v.operation_id = ANY($1::int[])`;
      params.push(operationIds);
    }

    const query = `
      SELECT
        COUNT(v.id) AS total,
        COUNT(CASE WHEN v.status = 'active' THEN 1 END) AS active,
        COUNT(CASE WHEN v.status = 'maintenance' THEN 1 END) AS maintenance,
        COUNT(CASE WHEN v.status = 'inactive' THEN 1 END) AS inactive,
        COUNT(CASE
          WHEN d.last_seen >= NOW() - make_interval(mins => ${this.ONLINE_THRESHOLD_MINUTES}) THEN 1
        END) AS online
      FROM vehicles v
      LEFT JOIN devices d ON d.id = v.current_device_id
      ${whereClause}
    `;

    const result = await this.dataSource.query(query, params);
    const row = result[0] ?? {};
    const total = parseInt(row.total ?? '0', 10);
    const online = parseInt(row.online ?? '0', 10);

    return {
      totalVehicles: total,
      activeVehicles: parseInt(row.active ?? '0', 10),
      maintenanceVehicles: parseInt(row.maintenance ?? '0', 10),
      inactiveVehicles: parseInt(row.inactive ?? '0', 10),
      onlineVehicles: online,
      offlineVehicles: total - online,
    };
  }

  /**
   * Estatísticas de dispositivos agregadas
   */
  private async getDeviceStatsAggregate(operationIds?: number[]): Promise<DeviceStatsAggregate> {
    let whereClause = 'WHERE 1=1';
    const params: (number | number[])[] = [];

    if (operationIds && operationIds.length > 0) {
      whereClause += ` AND v.operation_id = ANY($1::int[])`;
      params.push(operationIds);
    }

    const query = `
      SELECT
        COUNT(d.id) AS total,
        COUNT(CASE WHEN d.registration_status = 'pending' THEN 1 END) AS pending,
        COUNT(CASE WHEN d.registration_status = 'active' THEN 1 END) AS active,
        COUNT(CASE WHEN d.registration_status = 'suspended' THEN 1 END) AS suspended,
        COUNT(CASE
          WHEN d.last_seen >= NOW() - make_interval(mins => ${this.ONLINE_THRESHOLD_MINUTES}) THEN 1
        END) AS online
      FROM devices d
      INNER JOIN vehicles v ON v.current_device_id = d.id
      ${whereClause}
    `;

    const result = await this.dataSource.query(query, params);
    const row = result[0] ?? {};
    const total = parseInt(row.total ?? '0', 10);
    const online = parseInt(row.online ?? '0', 10);

    return {
      totalDevices: total,
      pendingDevices: parseInt(row.pending ?? '0', 10),
      activeDevices: parseInt(row.active ?? '0', 10),
      suspendedDevices: parseInt(row.suspended ?? '0', 10),
      onlineDevices: online,
      offlineDevices: total - online,
    };
  }

  /**
   * Estatísticas de telemetria no período
   */
  private async getTelemetryStats(
    operationIds: number[] | undefined,
    dataInicio: Date,
    dataFim: Date,
  ): Promise<TelemetryStats> {
    let whereClause = 'WHERE t.recorded_at BETWEEN $1 AND $2';
    const params: (Date | number[])[] = [dataInicio, dataFim];

    if (operationIds && operationIds.length > 0) {
      whereClause += ` AND v.operation_id = ANY($3::int[])`;
      params.push(operationIds);
    }

    const query = `
      SELECT
        COUNT(t.id) AS total_records,
        AVG(t.speed) AS avg_speed,
        MAX(t.speed) AS max_speed,
        AVG(t.fuel_level) AS avg_fuel,
        COUNT(CASE WHEN t.speed > 0 THEN 1 END) AS moving_count,
        COALESCE((
          SELECT SUM(device_km) FROM (
            SELECT t2.device_id, MAX(t2.mileage) - MIN(t2.mileage) AS device_km
            FROM telemetry t2
            INNER JOIN vehicles v2 ON v2.current_device_id = t2.device_id
            WHERE t2.recorded_at BETWEEN $1 AND $2
              AND t2.mileage IS NOT NULL
              ${operationIds && operationIds.length > 0 ? `AND v2.operation_id = ANY($3::int[])` : ''}
            GROUP BY t2.device_id
          ) sub
        ), 0) AS total_distance
      FROM telemetry t
      INNER JOIN vehicles v ON v.current_device_id = t.device_id
      ${whereClause}
    `;

    const result = await this.dataSource.query(query, params);
    const row = result[0] ?? {};

    // Calcular horas em movimento (assumindo registros a cada ~30s quando em movimento)
    const movingCount = parseInt(row.moving_count ?? '0', 10);
    const movingHours = movingCount * 30 / 3600; // 30 segundos por registro

    return {
      totalRecords: parseInt(row.total_records ?? '0', 10),
      avgSpeed: row.avg_speed ? parseFloat(parseFloat(row.avg_speed).toFixed(2)) : null,
      maxSpeed: row.max_speed ? parseFloat(parseFloat(row.max_speed).toFixed(2)) : null,
      totalDistance: row.total_distance ? parseFloat(parseFloat(row.total_distance).toFixed(2)) : null,
      avgFuelConsumption: row.avg_fuel ? parseFloat(parseFloat(row.avg_fuel).toFixed(2)) : null,
      movingHours: parseFloat(movingHours.toFixed(2)),
      stoppedHours: null, // Calculado separadamente se necessário
    };
  }

  /**
   * Estatísticas de alertas no período
   */
  private async getAlertStats(
    operationIds: number[] | undefined,
    dataInicio: Date,
    dataFim: Date,
  ): Promise<AlertStats> {
    let whereClause = 'WHERE ae.created_at BETWEEN $1 AND $2';
    const params: (Date | number[])[] = [dataInicio, dataFim];

    if (operationIds && operationIds.length > 0) {
      whereClause += ` AND v.operation_id = ANY($3::int[])`;
      params.push(operationIds);
    }

    const query = `
      SELECT
        COUNT(ae.id) AS total,
        COUNT(CASE WHEN ar.type::text IN ('battery', 'offline') THEN 1 END) AS low,
        COUNT(CASE WHEN ar.type::text IN ('fuel_drop', 'geofence') THEN 1 END) AS medium,
        COUNT(CASE WHEN ar.type::text IN ('rpm', 'coolant') THEN 1 END) AS high,
        COUNT(CASE WHEN ar.type::text = 'speed' THEN 1 END) AS critical,
        COUNT(CASE WHEN ae.status::text = 'resolved' THEN 1 END) AS resolved,
        COUNT(CASE WHEN ae.status::text IN ('new', 'seen') THEN 1 END) AS pending
      FROM alert_events ae
      INNER JOIN vehicles v ON v.id = ae.vehicle_id
      INNER JOIN alert_rules ar ON ar.id = ae.alert_rule_id
      ${whereClause}
    `;

    const result = await this.dataSource.query(query, params);
    const row = result[0] ?? {};

    return {
      totalAlerts: parseInt(row.total ?? '0', 10),
      lowCount: parseInt(row.low ?? '0', 10),
      mediumCount: parseInt(row.medium ?? '0', 10),
      highCount: parseInt(row.high ?? '0', 10),
      criticalCount: parseInt(row.critical ?? '0', 10),
      resolvedCount: parseInt(row.resolved ?? '0', 10),
      pendingCount: parseInt(row.pending ?? '0', 10),
    };
  }

  /**
   * Estatísticas de geocercas
   */
  private async getGeofenceStats(
    operationIds: number[] | undefined,
    dataInicio: Date,
    dataFim: Date,
  ): Promise<GeofenceStats> {
    // Contagem de geocercas ativas
    let geoWhereClause = 'WHERE g.status = \'active\'';
    const geoParams: number[][] = [];

    if (operationIds && operationIds.length > 0) {
      geoWhereClause += ` AND g.operation_id = ANY($1::int[])`;
      geoParams.push(operationIds);
    }

    const geoQuery = `
      SELECT COUNT(g.id) AS total
      FROM geofences g
      ${geoWhereClause}
    `;

    const geoResult = await this.dataSource.query(geoQuery, geoParams);
    const totalGeofences = parseInt(geoResult[0]?.total ?? '0', 10);

    // Para entradas/saídas/violações, simulamos com dados disponíveis
    // Em produção, teria tabela de geofence_events
    return {
      totalGeofences,
      entriesCount: 0, // TODO: Implementar quando tabela de eventos estiver disponível
      exitsCount: 0,
      violationsCount: 0,
    };
  }

  /**
   * Série temporal de KM por dia
   */
  private async getKmByDaySeries(
    operationIds: number[] | undefined,
    dataInicio: Date,
    dataFim: Date,
  ): Promise<ChartSeries[]> {
    let whereClause = 'WHERE t.recorded_at BETWEEN $1 AND $2';
    const params: (Date | number[])[] = [dataInicio, dataFim];

    if (operationIds && operationIds.length > 0) {
      whereClause += ` AND v.operation_id = ANY($3::int[])`;
      params.push(operationIds);
    }

    const query = `
      SELECT day, SUM(device_km) AS km
      FROM (
        SELECT
          DATE(t.recorded_at) AS day,
          t.device_id,
          MAX(t.mileage) - MIN(t.mileage) AS device_km
        FROM telemetry t
        INNER JOIN vehicles v ON v.current_device_id = t.device_id
        ${whereClause}
          AND t.mileage IS NOT NULL
        GROUP BY DATE(t.recorded_at), t.device_id
      ) sub
      GROUP BY day
      ORDER BY day ASC
    `;

    const result = await this.dataSource.query(query, params);

    const data: ChartDataPoint[] = result.map((row: { day: string; km: string }) => ({
      timestamp: new Date(row.day),
      value: parseFloat(row.km ?? '0'),
      label: row.day,
    }));

    return [{ name: 'KM/Dia', data }];
  }

  /**
   * Série temporal de alertas por dia
   */
  private async getAlertsByDaySeries(
    operationIds: number[] | undefined,
    dataInicio: Date,
    dataFim: Date,
  ): Promise<ChartSeries[]> {
    let whereClause = 'WHERE ae.created_at BETWEEN $1 AND $2';
    const params: (Date | number[])[] = [dataInicio, dataFim];

    if (operationIds && operationIds.length > 0) {
      whereClause += ` AND v.operation_id = ANY($3::int[])`;
      params.push(operationIds);
    }

    const query = `
      SELECT
        DATE(ae.created_at) AS day,
        COUNT(ae.id) AS count
      FROM alert_events ae
      INNER JOIN vehicles v ON v.id = ae.vehicle_id
      ${whereClause}
      GROUP BY DATE(ae.created_at)
      ORDER BY day ASC
    `;

    const result = await this.dataSource.query(query, params);

    const data: ChartDataPoint[] = result.map((row: { day: string; count: string }) => ({
      timestamp: new Date(row.day),
      value: parseInt(row.count ?? '0', 10),
      label: row.day,
    }));

    return [{ name: 'Alertas/Dia', data }];
  }

  /**
   * Data de início padrão (7 dias atrás)
   */
  private getDefaultStartDate(): Date {
    const date = new Date();
    date.setDate(date.getDate() - 7);
    date.setHours(0, 0, 0, 0);
    return date;
  }

  // ==========================================
  // MNY-150: Export de Relatórios
  // ==========================================

  /**
   * Exporta dados do dashboard para CSV
   */
  async exportDashboardCsv(
    filter?: DashboardFilterInput,
  ): Promise<{ csv: string; filename: string }> {
    const stats = await this.getDashboardStats(filter);
    const dataInicio = filter?.dataInicio ?? this.getDefaultStartDate();
    const dataFim = filter?.dataFim ?? new Date();

    // Criar CSV com múltiplas seções
    const csvStringifier = createObjectCsvStringifier({
      header: [
        { id: 'category', title: 'CATEGORIA' },
        { id: 'metric', title: 'MÉTRICA' },
        { id: 'value', title: 'VALOR' },
      ],
    });

    const records = [
      // Veículos
      { category: 'VEÍCULOS', metric: 'Total', value: stats.vehicles.totalVehicles },
      { category: 'VEÍCULOS', metric: 'Ativos', value: stats.vehicles.activeVehicles },
      { category: 'VEÍCULOS', metric: 'Em Manutenção', value: stats.vehicles.maintenanceVehicles },
      { category: 'VEÍCULOS', metric: 'Inativos', value: stats.vehicles.inactiveVehicles },
      { category: 'VEÍCULOS', metric: 'Online', value: stats.vehicles.onlineVehicles },
      { category: 'VEÍCULOS', metric: 'Offline', value: stats.vehicles.offlineVehicles },
      // Dispositivos
      { category: 'DISPOSITIVOS', metric: 'Total', value: stats.devices.totalDevices },
      { category: 'DISPOSITIVOS', metric: 'Pendentes', value: stats.devices.pendingDevices },
      { category: 'DISPOSITIVOS', metric: 'Ativos', value: stats.devices.activeDevices },
      { category: 'DISPOSITIVOS', metric: 'Suspensos', value: stats.devices.suspendedDevices },
      { category: 'DISPOSITIVOS', metric: 'Online', value: stats.devices.onlineDevices },
      { category: 'DISPOSITIVOS', metric: 'Offline', value: stats.devices.offlineDevices },
      // Telemetria
      { category: 'TELEMETRIA', metric: 'Total de Registros', value: stats.telemetry.totalRecords },
      { category: 'TELEMETRIA', metric: 'Velocidade Média (km/h)', value: stats.telemetry.avgSpeed ?? 0 },
      { category: 'TELEMETRIA', metric: 'Velocidade Máxima (km/h)', value: stats.telemetry.maxSpeed ?? 0 },
      { category: 'TELEMETRIA', metric: 'Distância Total (km)', value: stats.telemetry.totalDistance ?? 0 },
      { category: 'TELEMETRIA', metric: 'Horas em Movimento', value: stats.telemetry.movingHours ?? 0 },
      // Alertas
      { category: 'ALERTAS', metric: 'Total', value: stats.alerts.totalAlerts },
      { category: 'ALERTAS', metric: 'Baixa Severidade', value: stats.alerts.lowCount },
      { category: 'ALERTAS', metric: 'Média Severidade', value: stats.alerts.mediumCount },
      { category: 'ALERTAS', metric: 'Alta Severidade', value: stats.alerts.highCount },
      { category: 'ALERTAS', metric: 'Crítica', value: stats.alerts.criticalCount },
      { category: 'ALERTAS', metric: 'Resolvidos', value: stats.alerts.resolvedCount },
      { category: 'ALERTAS', metric: 'Pendentes', value: stats.alerts.pendingCount },
      // Geocercas
      { category: 'GEOCERCAS', metric: 'Total Ativas', value: stats.geofences.totalGeofences },
      { category: 'GEOCERCAS', metric: 'Entradas', value: stats.geofences.entriesCount },
      { category: 'GEOCERCAS', metric: 'Saídas', value: stats.geofences.exitsCount },
      { category: 'GEOCERCAS', metric: 'Violações', value: stats.geofences.violationsCount },
    ];

    const csv = csvStringifier.getHeaderString() + csvStringifier.stringifyRecords(records);
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `dashboard-report-${dateStr}.csv`;

    return { csv, filename };
  }

  /**
   * Publica atualização de stats no Redis PubSub
   */
  async publishStatsUpdate(operationId: number, stats: DashboardStats): Promise<void> {
    const channel = `dashboard:stats:updated:${operationId}`;
    const payload = {
      operationId,
      stats,
      timestamp: new Date(),
    };

    try {
      await this.redis.publish(channel, JSON.stringify(payload));
      this.logger.debug(`Published stats update for operation ${operationId}`);
    } catch (error) {
      this.logger.error(`Failed to publish stats update: ${error}`);
    }
  }
}
