import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import Redis from 'ioredis';
import { TripStatus } from './types/trip.types';

interface TripRow {
  vehicle_id: number;
  vehicle_plate: string;
  origin_geofence_id: number;
  origin_name: string | null;
  origin_type: string | null;
  origin_status: string | null;
  destination_geofence_id: number;
  destination_name: string | null;
  destination_type: string | null;
  destination_status: string | null;
  load_start_at: Date;
  load_end_at: Date | null;
  unload_start_at: Date | null;
  unload_end_at: Date | null;
  queue_time_secs: number | null;
  loading_time_secs: number | null;
}

interface SankeyRow {
  origin_geofence_id: number;
  origin_name: string;
  destination_geofence_id: number;
  destination_name: string;
  trip_count: number;
  avg_travel_time_secs: number;
}

@Injectable()
export class TripsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TripsService.name);
  private redis!: Redis;
  private readonly SANKEY_CACHE_TTL = 300;
  private readonly SANKEY_CACHE_PREFIX = 'sankey';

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
  }

  async onModuleDestroy() {
    if (this.redis) await this.redis.quit();
  }

  async getTrips(filter: {
    operationId: number;
    startDate: Date;
    endDate: Date;
    vehicleId?: number;
    limit: number;
    offset: number;
  }) {
    const vehicleFilter = filter.vehicleId ? 'AND v.id = $4' : '';
    const params: unknown[] = [filter.operationId, filter.startDate, filter.endDate];
    if (filter.vehicleId) params.push(filter.vehicleId);

    // Base CTE: detect geofence transitions (consecutive non-zero entries)
    // and pair each entry with the next as origin→destination.
    // Note: This pairs any consecutive distinct geofence entries, not
    // full Carga→Descarga cycles. Cycle-type filtering is handled via
    // operation_geofences.type at the application/UI level.
    const baseCte = `
      WITH transitions AS (
        SELECT
          v.id AS vehicle_id,
          v.plate AS vehicle_plate,
          t.geofence_id,
          t.recorded_at,
          t.cycle_start_at,
          t.cycle_end_at,
          t.queue_time_secs,
          t.loading_time_secs,
          LAG(t.geofence_id) OVER w AS prev_geofence_id
        FROM telemetry t
        JOIN devices d ON d.id = t.device_id
        JOIN vehicles v ON v.current_device_id = d.id
        WHERE v.operation_id = $1
          AND t.recorded_at BETWEEN $2 AND $3
          AND t.geofence_id IS NOT NULL
          ${vehicleFilter}
        WINDOW w AS (PARTITION BY v.id ORDER BY t.recorded_at)
      ),
      geofence_entries AS (
        SELECT *
        FROM transitions
        WHERE geofence_id > 0
          AND (prev_geofence_id IS NULL OR geofence_id != prev_geofence_id)
      ),
      paired AS (
        SELECT
          ge.vehicle_id,
          ge.vehicle_plate,
          ge.geofence_id AS origin_geofence_id,
          ge.recorded_at AS load_start_at,
          ge.cycle_end_at AS load_end_at,
          ge.queue_time_secs,
          ge.loading_time_secs,
          LEAD(ge.geofence_id) OVER w AS destination_geofence_id,
          LEAD(ge.recorded_at) OVER w AS unload_start_at,
          LEAD(ge.cycle_end_at) OVER w AS unload_end_at
        FROM geofence_entries ge
        WINDOW w AS (PARTITION BY ge.vehicle_id ORDER BY ge.recorded_at)
      )`;

    // Count query: total classified + unclassified in SQL
    const nextParam = filter.vehicleId ? 5 : 4;
    const countSql = `
      ${baseCte}
      SELECT
        COUNT(*) FILTER (WHERE og_origin.status = 'active' AND og_dest.status = 'active')::int AS classified_count,
        COUNT(*) FILTER (WHERE og_origin.status IS DISTINCT FROM 'active' OR og_dest.status IS DISTINCT FROM 'active')::int AS unclassified_count
      FROM paired p
      LEFT JOIN operation_geofences og_origin
        ON og_origin.operation_id = $1
        AND og_origin.device_geofence_id = p.origin_geofence_id
      LEFT JOIN operation_geofences og_dest
        ON og_dest.operation_id = $1
        AND og_dest.device_geofence_id = p.destination_geofence_id
      WHERE p.destination_geofence_id IS NOT NULL
        AND p.origin_geofence_id != p.destination_geofence_id
    `;

    // Data query: paginated classified trips via SQL LIMIT/OFFSET
    const dataSql = `
      ${baseCte}
      SELECT
        p.vehicle_id,
        p.vehicle_plate,
        p.origin_geofence_id,
        og_origin.name AS origin_name,
        og_origin.type AS origin_type,
        og_origin.status AS origin_status,
        p.destination_geofence_id,
        og_dest.name AS destination_name,
        og_dest.type AS destination_type,
        og_dest.status AS destination_status,
        p.load_start_at,
        p.load_end_at,
        p.unload_start_at,
        p.unload_end_at,
        p.queue_time_secs,
        p.loading_time_secs
      FROM paired p
      JOIN operation_geofences og_origin
        ON og_origin.operation_id = $1
        AND og_origin.device_geofence_id = p.origin_geofence_id
        AND og_origin.status = 'active'
      JOIN operation_geofences og_dest
        ON og_dest.operation_id = $1
        AND og_dest.device_geofence_id = p.destination_geofence_id
        AND og_dest.status = 'active'
      WHERE p.destination_geofence_id IS NOT NULL
        AND p.origin_geofence_id != p.destination_geofence_id
      ORDER BY p.load_start_at DESC
      LIMIT $${nextParam} OFFSET $${nextParam + 1}
    `;

    const dataParams = [...params, filter.limit, filter.offset];

    const [counts, rows] = await Promise.all([
      this.dataSource.query(countSql, params) as Promise<[{ classified_count: number; unclassified_count: number }]>,
      this.dataSource.query(dataSql, dataParams) as Promise<TripRow[]>,
    ]);

    const total = counts[0].classified_count;
    const unclassifiedCount = counts[0].unclassified_count;
    const paginated = rows;

    const items = paginated.map((r) => {
      const travelTimeSecs =
        r.load_end_at && r.unload_start_at
          ? Math.round(
              (new Date(r.unload_start_at).getTime() - new Date(r.load_end_at).getTime()) / 1000,
            )
          : null;

      const totalCycleTimeSecs = r.unload_end_at
        ? Math.round(
            (new Date(r.unload_end_at).getTime() - new Date(r.load_start_at).getTime()) / 1000,
          )
        : null;

      return {
        id: `${r.vehicle_id}-${new Date(r.load_start_at).getTime()}`,
        vehicleId: r.vehicle_id,
        vehiclePlate: r.vehicle_plate,
        originGeofenceId: r.origin_geofence_id,
        originName: r.origin_name,
        originType: r.origin_type,
        destinationGeofenceId: r.destination_geofence_id,
        destinationName: r.destination_name,
        destinationType: r.destination_type,
        loadStartAt: r.load_start_at,
        loadEndAt: r.load_end_at ?? undefined,
        unloadStartAt: r.unload_start_at ?? undefined,
        unloadEndAt: r.unload_end_at ?? undefined,
        queueTimeSecs: r.queue_time_secs ?? undefined,
        loadingTimeSecs: r.loading_time_secs ?? undefined,
        travelTimeSecs: travelTimeSecs ?? undefined,
        totalCycleTimeSecs: totalCycleTimeSecs ?? undefined,
        status: r.unload_end_at ? TripStatus.COMPLETE : TripStatus.IN_PROGRESS,
      };
    });

    return { items, total, unclassifiedCount };
  }

  async getSankeyData(filter: {
    operationId: number;
    startDate: Date;
    endDate: Date;
    vehicleId?: number;
  }) {
    const cacheKey = `${this.SANKEY_CACHE_PREFIX}:${filter.operationId}:${filter.startDate.toISOString()}:${filter.endDate.toISOString()}:${filter.vehicleId ?? 'all'}`;

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed?.computedAt) {
          parsed.computedAt = new Date(parsed.computedAt);
        }
        return parsed;
      }
    } catch {
      this.logger.warn('Redis cache read error for sankey');
    }

    const result = await this.computeSankeyAggregation(filter);

    try {
      await this.redis.setex(cacheKey, this.SANKEY_CACHE_TTL, JSON.stringify(result));
    } catch {
      this.logger.warn('Redis cache write error for sankey');
    }

    return result;
  }

  private async computeSankeyAggregation(filter: {
    operationId: number;
    startDate: Date;
    endDate: Date;
    vehicleId?: number;
  }) {
    const vehicleFilter = filter.vehicleId ? 'AND v.id = $4' : '';
    const params: unknown[] = [filter.operationId, filter.startDate, filter.endDate];
    if (filter.vehicleId) params.push(filter.vehicleId);

    const sql = `
      WITH transitions AS (
        SELECT
          v.id AS vehicle_id,
          t.geofence_id,
          t.recorded_at,
          t.cycle_end_at,
          LAG(t.geofence_id) OVER w AS prev_geofence_id
        FROM telemetry t
        JOIN devices d ON d.id = t.device_id
        JOIN vehicles v ON v.current_device_id = d.id
        WHERE v.operation_id = $1
          AND t.recorded_at BETWEEN $2 AND $3
          AND t.geofence_id IS NOT NULL
          ${vehicleFilter}
        WINDOW w AS (PARTITION BY v.id ORDER BY t.recorded_at)
      ),
      geofence_entries AS (
        SELECT *
        FROM transitions
        WHERE geofence_id > 0
          AND (prev_geofence_id IS NULL OR geofence_id != prev_geofence_id)
      ),
      paired AS (
        SELECT
          ge.geofence_id AS origin_id,
          ge.cycle_end_at AS origin_end,
          LEAD(ge.geofence_id) OVER w AS dest_id,
          LEAD(ge.recorded_at) OVER w AS dest_start
        FROM geofence_entries ge
        WINDOW w AS (PARTITION BY ge.vehicle_id ORDER BY ge.recorded_at)
      )
      SELECT
        p.origin_id AS origin_geofence_id,
        COALESCE(og_o.name, 'Geofence #' || p.origin_id) AS origin_name,
        p.dest_id AS destination_geofence_id,
        COALESCE(og_d.name, 'Geofence #' || p.dest_id) AS destination_name,
        COUNT(*)::int AS trip_count,
        COALESCE(AVG(
          CASE WHEN p.origin_end IS NOT NULL AND p.dest_start IS NOT NULL
          THEN EXTRACT(EPOCH FROM (p.dest_start - p.origin_end))::int
          END
        ), 0)::int AS avg_travel_time_secs
      FROM paired p
      JOIN operation_geofences og_o
        ON og_o.operation_id = $1
        AND og_o.device_geofence_id = p.origin_id
        AND og_o.status = 'active'
      JOIN operation_geofences og_d
        ON og_d.operation_id = $1
        AND og_d.device_geofence_id = p.dest_id
        AND og_d.status = 'active'
      WHERE p.dest_id IS NOT NULL
        AND p.origin_id != p.dest_id
      GROUP BY p.origin_id, og_o.name, p.dest_id, og_d.name
      ORDER BY trip_count DESC
    `;

    const flows: SankeyRow[] = await this.dataSource.query(sql, params);

    // Count unclassified
    const unclassifiedSql = `
      WITH transitions AS (
        SELECT
          v.id AS vehicle_id,
          t.geofence_id,
          t.recorded_at,
          LAG(t.geofence_id) OVER w AS prev_geofence_id
        FROM telemetry t
        JOIN devices d ON d.id = t.device_id
        JOIN vehicles v ON v.current_device_id = d.id
        WHERE v.operation_id = $1
          AND t.recorded_at BETWEEN $2 AND $3
          AND t.geofence_id IS NOT NULL
          ${vehicleFilter}
        WINDOW w AS (PARTITION BY v.id ORDER BY t.recorded_at)
      ),
      geofence_entries AS (
        SELECT * FROM transitions
        WHERE geofence_id > 0
          AND (prev_geofence_id IS NULL OR geofence_id != prev_geofence_id)
      ),
      paired AS (
        SELECT
          ge.geofence_id AS origin_id,
          LEAD(ge.geofence_id) OVER (PARTITION BY ge.vehicle_id ORDER BY ge.recorded_at) AS dest_id
        FROM geofence_entries ge
      )
      SELECT COUNT(*)::int AS cnt
      FROM paired p
      LEFT JOIN operation_geofences og_o
        ON og_o.operation_id = $1 AND og_o.device_geofence_id = p.origin_id AND og_o.status = 'active'
      LEFT JOIN operation_geofences og_d
        ON og_d.operation_id = $1 AND og_d.device_geofence_id = p.dest_id AND og_d.status = 'active'
      WHERE p.dest_id IS NOT NULL
        AND p.origin_id != p.dest_id
        AND (og_o.id IS NULL OR og_d.id IS NULL)
    `;

    const [{ cnt }] = await this.dataSource.query(unclassifiedSql, params);

    // Persist to trip_aggregations
    try {
      await this.dataSource.query(
        `DELETE FROM trip_aggregations WHERE operation_id = $1 AND period_start = $2 AND period_end = $3`,
        [filter.operationId, filter.startDate, filter.endDate],
      );

      for (const f of flows) {
        await this.dataSource.query(
          `INSERT INTO trip_aggregations
           (operation_id, origin_geofence_id, destination_geofence_id, trip_count, avg_travel_time_secs, period_start, period_end, computed_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, now())
           ON CONFLICT (operation_id, origin_geofence_id, destination_geofence_id, period_start, period_end)
           DO UPDATE SET trip_count = $4, avg_travel_time_secs = $5, computed_at = now()`,
          [filter.operationId, f.origin_geofence_id, f.destination_geofence_id, f.trip_count, f.avg_travel_time_secs, filter.startDate, filter.endDate],
        );
      }
    } catch (err) {
      this.logger.warn('Failed to persist trip aggregation:', err);
    }

    return {
      flows: flows.map((f) => ({
        originGeofenceId: f.origin_geofence_id,
        originName: f.origin_name,
        destinationGeofenceId: f.destination_geofence_id,
        destinationName: f.destination_name,
        tripCount: f.trip_count,
        avgTravelTimeSecs: f.avg_travel_time_secs,
      })),
      computedAt: new Date(),
      unclassifiedCount: cnt,
    };
  }
}
