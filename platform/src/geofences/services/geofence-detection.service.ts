import { Injectable, Logger, OnModuleInit, OnModuleDestroy, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Redis from 'ioredis';
import {
  Geofence,
  GeofenceTriggerOn,
  GeofenceStatus,
} from '../../entities/geofence.entity';
import { Vehicle } from '../../entities/vehicle.entity';

/**
 * Payload for geofence entry/exit events
 */
export interface GeofenceEventPayload {
  geofenceId: number;
  vehicleId: number;
  deviceId: string;
  position: {
    latitude: number;
    longitude: number;
  };
  triggeredAt: string;
}

/**
 * Vehicle state tracking in geofence
 */
interface VehicleGeofenceState {
  geofenceIds: number[];
  lastUpdated: number;
}

/**
 * Service for real-time geofence entry/exit detection
 *
 * Subscribes to telemetry via Redis pub/sub, queries PostGIS ST_Within
 * to detect transitions, and publishes entry/exit events.
 *
 * Performance target: <50ms per telemetry point even with 20+ geofences
 */
@Injectable()
export class GeofenceDetectionService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(GeofenceDetectionService.name);
  private redis!: Redis;
  private subscriber!: Redis;
  private isSubscribed = false;

  // Cache geofences in memory (refreshed periodically)
  private geofencesCache: Map<number, Geofence> = new Map();
  private cacheRefreshInterval?: NodeJS.Timeout;

  // Reconnection backoff for subscriber
  private reconnectAttempts = 0;
  private readonly MAX_RECONNECT_ATTEMPTS = 5;

  constructor(
    @InjectRepository(Geofence)
    private readonly geofenceRepo: Repository<Geofence>,
    @InjectRepository(Vehicle)
    private readonly vehicleRepo: Repository<Vehicle>,
    private readonly configService: ConfigService,
    @Inject('REDIS_MAIN') private readonly redisMain: Redis,
    @Inject('REDIS_SUBSCRIBER') private readonly redisSubscriber: Redis,
  ) {
    this.redis = this.redisMain;
    this.subscriber = this.redisSubscriber;
  }

  private getRedisConfig() {
    return {
      host: this.configService.get<string>('REDIS_HOST', 'localhost'),
      port: this.configService.get<number>('REDIS_PORT', 6379),
      password: this.configService.get<string>('REDIS_PASSWORD'),
      retryStrategy: (times: number) => {
        const delay = Math.min(times * 50, 2000);
        this.logger.warn(`Redis connection lost. Retrying in ${delay}ms...`);
        return delay;
      },
    };
  }

  async onModuleInit() {
    this.logger.log('Initializing GeofenceDetectionService');
    await this.refreshGeofenceCache();
    this.startCacheRefresh();
    await this.subscribeToTelemetry();
  }

  async onModuleDestroy() {
    this.logger.log('Destroying GeofenceDetectionService');
    await this.unsubscribeFromTelemetry();
    this.stopCacheRefresh();
    await this.subscriber.quit();
  }

  /**
   * Subscribe to telemetry channel and process incoming messages
   */
  private async subscribeToTelemetry(): Promise<void> {
    if (this.isSubscribed) {
      return;
    }

    try {
      await this.subscriber.subscribe('telemetry:location', async (err) => {
        if (err) {
          this.logger.error('Failed to subscribe to telemetry channel', err);
          return;
        }
        this.logger.log('Subscribed to telemetry:location channel');
      });

      this.subscriber.on('message', async (channel, message) => {
        if (channel === 'telemetry:location') {
          await this.processTelemetry(message);
        }
      });

      this.subscriber.on('error', async (err) => {
        this.logger.error(`Redis subscriber error: ${err.message}`);
        
        if (this.reconnectAttempts < this.MAX_RECONNECT_ATTEMPTS) {
          this.reconnectAttempts++;
          const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
          this.logger.warn(
            `Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.MAX_RECONNECT_ATTEMPTS})`,
          );
          
          await new Promise(resolve => setTimeout(resolve, delay));
          await this.subscribeToTelemetry();
        } else {
          this.logger.error('Max reconnection attempts reached. Manual intervention required.');
        }
      });

      // Reset on successful connection
      this.subscriber.on('ready', () => {
        this.reconnectAttempts = 0;
      });

      this.isSubscribed = true;
    } catch (error) {
      this.logger.error('Error subscribing to telemetry', error);
      throw error;
    }
  }

  /**
   * Unsubscribe from telemetry channel
   */
  private async unsubscribeFromTelemetry(): Promise<void> {
    if (!this.isSubscribed) {
      return;
    }

    try {
      await this.subscriber.unsubscribe('telemetry:location');
      this.isSubscribed = false;
      this.logger.log('Unsubscribed from telemetry:location channel');
    } catch (error) {
      this.logger.error('Error unsubscribing from telemetry', error);
    }
  }

  /**
   * Refresh geofences cache from database
   * Called on startup and periodically
   */
  private async refreshGeofenceCache(): Promise<void> {
    try {
      const geofences = await this.geofenceRepo.find({
        where: { status: GeofenceStatus.ACTIVE },
      });

      this.geofencesCache.clear();
      for (const geofence of geofences) {
        this.geofencesCache.set(geofence.id, geofence);
      }

      this.logger.debug(`Refreshed geofence cache: ${geofences.length} active geofences`);
    } catch (error) {
      this.logger.error('Error refreshing geofence cache', error);
    }
  }

  /**
   * Start periodic cache refresh (every 5 minutes)
   */
  private startCacheRefresh(): void {
    this.cacheRefreshInterval = setInterval(async () => {
      await this.refreshGeofenceCache();
    }, 5 * 60 * 1000);
  }

  /**
   * Stop periodic cache refresh
   */
  private stopCacheRefresh(): void {
    if (this.cacheRefreshInterval) {
      clearInterval(this.cacheRefreshInterval);
    }
  }

  /**
   * Process incoming telemetry and detect geofence transitions
   */
  private async processTelemetry(message: string): Promise<void> {
    const startTime = Date.now();

    try {
      const telemetry = JSON.parse(message);
      const { vehicleId, deviceId, latitude, longitude, timestamp } = telemetry;

      if (!vehicleId || latitude === undefined || longitude === undefined) {
        this.logger.warn({ 
          context: 'GeofenceDetectionService', 
          vehicleId, 
          error: 'Invalid telemetry message' 
        }, 'Invalid telemetry message received');
        return;
      }

      this.logger.debug({ 
        context: 'GeofenceDetectionService', 
        vehicleId, 
        deviceId, 
        position: { latitude, longitude } 
      }, `Processing telemetry for vehicle ${vehicleId}`);

      // Get current state from Redis
      const stateKey = `geofence:${vehicleId}:state`;
      const stateData = await this.redis.get(stateKey);
      const previousState: VehicleGeofenceState = stateData
        ? JSON.parse(stateData)
        : { geofenceIds: [], lastUpdated: 0 };

      // Query which geofences contain this position (PostGIS ST_Within)
      const currentGeofenceIds = await this.queryGeofencesAtPosition(
        vehicleId,
        latitude,
        longitude,
      );

      // Detect transitions
      const entryGeofences = currentGeofenceIds.filter(
        (id) => !previousState.geofenceIds.includes(id),
      );
      const exitGeofences = previousState.geofenceIds.filter(
        (id) => !currentGeofenceIds.includes(id),
      );

      // Publish entry events
      for (const geofenceId of entryGeofences) {
        this.logger.log({
          context: 'GeofenceDetectionService',
          vehicleId,
          geofenceId,
          eventType: 'entry',
          position: { latitude, longitude }
        }, `Geofence entry detected: vehicle ${vehicleId} entered geofence ${geofenceId}`);
        await this.publishGeofenceEvent('entry', geofenceId, vehicleId, deviceId, {
          latitude,
          longitude,
        });
      }

      // Publish exit events
      for (const geofenceId of exitGeofences) {
        this.logger.log({
          context: 'GeofenceDetectionService',
          vehicleId,
          geofenceId,
          eventType: 'exit',
          position: { latitude, longitude }
        }, `Geofence exit detected: vehicle ${vehicleId} exited geofence ${geofenceId}`);
        await this.publishGeofenceEvent('exit', geofenceId, vehicleId, deviceId, {
          latitude,
          longitude,
        });
      }

      // Update state in Redis
      const newState: VehicleGeofenceState = {
        geofenceIds: currentGeofenceIds,
        lastUpdated: Date.now(),
      };
      await this.redis.setex(stateKey, 86400, JSON.stringify(newState));

      const elapsed = Date.now() - startTime;
      if (elapsed > 50) {
        this.logger.warn({
          context: 'GeofenceDetectionService',
          vehicleId,
          elapsedMs: elapsed,
          geofenceCount: currentGeofenceIds.length,
          entryCount: entryGeofences.length,
          exitCount: exitGeofences.length,
        }, `Slow geofence detection: ${elapsed}ms for vehicle ${vehicleId}`);
      } else {
        this.logger.debug({
          context: 'GeofenceDetectionService',
          vehicleId,
          elapsedMs: elapsed,
        }, `Processed telemetry in ${elapsed}ms`);
      }
    } catch (error) {
      this.logger.error({
        context: 'GeofenceDetectionService',
        error: error instanceof Error ? error.message : String(error),
      }, 'Error processing telemetry');
    }
  }

  /**
   * Query which geofences contain the given position using PostGIS ST_Within
   * Returns sorted array of geofence IDs for consistent caching
   */
  private async queryGeofencesAtPosition(
    vehicleId: number,
    latitude: number,
    longitude: number,
  ): Promise<number[]> {
    try {
      // Get vehicle to find its operation
      const vehicle = await this.vehicleRepo.findOne({
        where: { id: vehicleId },
      });

      if (!vehicle) {
        this.logger.warn({
          context: 'GeofenceDetectionService',
          vehicleId,
        }, `Vehicle ${vehicleId} not found`);
        return [];
      }

      // Query: find all geofences where ST_Within(point, geometry) = true
      // Using PostGIS spatial functions for accurate containment
      const result = await this.geofenceRepo.query(
        `
        SELECT g.id
        FROM geofence g
        WHERE g.operation_id = $1
          AND g.status = $2
          AND ST_Within(
            ST_SetSRID(ST_Point($3, $4), 4326),
            ST_SetSRID(ST_GeomFromGeoJSON(g.geometry), 4326)
          )
        ORDER BY g.id ASC
        `,
        [vehicle.operationId, GeofenceStatus.ACTIVE, longitude, latitude],
      );

      return result.map((row: { id: number }) => row.id);
    } catch (error) {
      this.logger.error({
        context: 'GeofenceDetectionService',
        vehicleId,
        latitude,
        longitude,
        error: error instanceof Error ? error.message : String(error),
      }, `Error querying geofences at position (${latitude}, ${longitude})`);
      return [];
    }
  }

  /**
   * Publish a geofence entry/exit event
   */
  private async publishGeofenceEvent(
    eventType: 'entry' | 'exit',
    geofenceId: number,
    vehicleId: number,
    deviceId: string,
    position: { latitude: number; longitude: number },
  ): Promise<void> {
    try {
      const geofence = this.geofencesCache.get(geofenceId);
      if (!geofence) {
        this.logger.warn({
          context: 'GeofenceDetectionService',
          geofenceId,
          vehicleId,
          eventType,
        }, `Geofence ${geofenceId} not in cache`);
        return;
      }

      // Check if this event should be triggered
      const shouldTrigger = this.shouldTriggerEvent(
        eventType as any,
        geofence,
        vehicleId,
      );

      if (!shouldTrigger) {
        this.logger.debug({
          context: 'GeofenceDetectionService',
          geofenceId,
          vehicleId,
          eventType,
          reason: 'vehicle not matched by config',
        }, `Skipping ${eventType} event for geofence ${geofenceId} (vehicle ${vehicleId} not matched by config)`);
        return;
      }

      const payload: GeofenceEventPayload = {
        geofenceId,
        vehicleId,
        deviceId,
        position,
        triggeredAt: new Date().toISOString(),
      };

      const channel = `geofence:${eventType}`;
      const published = await this.redis.publish(channel, JSON.stringify(payload));

      this.logger.log({
        context: 'GeofenceDetectionService',
        geofenceId,
        vehicleId,
        deviceId,
        eventType,
        subscribers: published,
        channel,
      }, `Published ${eventType} event for geofence ${geofenceId}, vehicle ${vehicleId} (${published} subscribers)`);
    } catch (error) {
      this.logger.error({
        context: 'GeofenceDetectionService',
        geofenceId,
        vehicleId,
        eventType,
        error: error instanceof Error ? error.message : String(error),
      }, `Error publishing ${eventType} event`);
    }
  }

  /**
   * Check if an event should be triggered based on geofence configuration
   */
  private shouldTriggerEvent(
    eventType: 'entry' | 'exit',
    geofence: Geofence,
    vehicleId: number,
  ): boolean {
    // Check trigger_on configuration
    // Map: 'entry' → 'enter', 'exit' → 'exit'
    const triggerKey = eventType === 'entry' ? 'enter' : 'exit';
    if (
      geofence.triggerOn !== GeofenceTriggerOn.BOTH &&
      geofence.triggerOn !== triggerKey
    ) {
      return false;
    }

    // Check active_hours (if configured)
    if (geofence.activeHours) {
      if (!this.isWithinActiveHours(geofence.activeHours)) {
        return false;
      }
    }

    // Check vehicle_ids (if configured)
    if (geofence.vehicleIds && geofence.vehicleIds.length > 0) {
      if (!geofence.vehicleIds.includes(vehicleId)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Check if current time is within active_hours range
   */
  private isWithinActiveHours(activeHours: Record<string, unknown> | { start: string; end: string }): boolean {
    try {
      if (!activeHours || typeof activeHours !== 'object') return true;
      
      const hours = activeHours as { start?: string; end?: string };
      if (!hours.start || !hours.end) return true;

      const now = new Date();
      const currentTime = now.getHours() * 60 + now.getMinutes();

      const [startHour, startMin] = (hours.start as string).split(':').map(Number);
      const [endHour, endMin] = (hours.end as string).split(':').map(Number);

      const startTime = startHour * 60 + startMin;
      const endTime = endHour * 60 + endMin;

      // Handle overnight ranges (e.g., 22:00 to 06:00)
      if (startTime <= endTime) {
        return currentTime >= startTime && currentTime <= endTime;
      } else {
        return currentTime >= startTime || currentTime <= endTime;
      }
    } catch (error) {
      this.logger.warn('Error checking active hours', error);
      return true;
    }
  }

  /**
   * Get current geofence state for a vehicle
   */
  async getVehicleGeofenceState(vehicleId: number): Promise<number[]> {
    try {
      const stateKey = `geofence:${vehicleId}:state`;
      const stateData = await this.redis.get(stateKey);
      if (!stateData) {
        return [];
      }
      const state: VehicleGeofenceState = JSON.parse(stateData);
      return state.geofenceIds;
    } catch (error) {
      this.logger.error(`Error getting geofence state for vehicle ${vehicleId}`, error);
      return [];
    }
  }

  /**
   * Clear geofence state for a vehicle (useful for testing or reset)
   */
  async clearVehicleGeofenceState(vehicleId: number): Promise<void> {
    try {
      const stateKey = `geofence:${vehicleId}:state`;
      await this.redis.del(stateKey);
      this.logger.log(`Cleared geofence state for vehicle ${vehicleId}`);
    } catch (error) {
      this.logger.error(
        `Error clearing geofence state for vehicle ${vehicleId}`,
        error,
      );
    }
  }
}