import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import Redis from 'ioredis';
import { Geofence, GeofenceStatus, GeofenceTriggerOn } from '../../entities/geofence.entity';
import { RedisEventHandler, RedisSubscriberService } from '../../websocket/redis-subscriber.service';
import { TelemetryReceivedEvent } from '../../websocket/dto/telemetry-events.dto';

/**
 * Geofence Detection Service - Detecção de entrada/saída de geocercas em tempo real
 *
 * Funcionalidades:
 * - Recebe telemetria via Redis pub/sub
 * - Query PostGIS ST_Within para detecção geoespacial
 * - Rastreia estado anterior (dentro/fora) em Redis
 * - Detecta transições ENTRY/EXIT
 * - Respeita trigger_on, active_hours, vehicle_ids
 * - Publica eventos de entrada/saída
 * - Performance <50ms por consulta
 */

interface GeofenceState {
  geofenceId: number;
  isInside: boolean;
  lastUpdate: number;
}

interface GeofenceDetectionResult {
  geofenceId: number;
  geofenceName: string;
  vehicleId: number;
  deviceId: number;
  isInside: boolean;
  previouslyInside: boolean;
  transitionType: 'ENTRY' | 'EXIT' | null;
  position: { lat: number; lon: number };
  timestamp: Date;
}

interface GeofenceEvent {
  geofenceId: number;
  geofenceName: string;
  vehicleId: number;
  deviceId: number;
  eventType: 'ENTRY' | 'EXIT';
  position: { lat: number; lon: number };
  triggeredAt: string;
}

@Injectable()
export class GeofenceDetectionService implements OnModuleInit, OnModuleDestroy, RedisEventHandler {
  private readonly logger = new Logger(GeofenceDetectionService.name);
  private publisher!: Redis;
  private stateManager!: Redis;
  private geofenceCache: Map<number, Geofence> = new Map();
  private vehicleCache: Map<number, { vehicleId: number; timestamp: number }> = new Map();
  private readonly STATE_TTL = 24 * 60 * 60; // 24 horas em segundos
  private readonly VEHICLE_CACHE_TTL = 5 * 60 * 1000; // 5 minutos em ms

  constructor(
    private dataSource: DataSource,
    @InjectRepository(Geofence)
    private geofenceRepository: Repository<Geofence>,
    private configService: ConfigService,
    private redisSubscriber: RedisSubscriberService,
  ) {}

  async onModuleInit() {
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = this.configService.get<number>('REDIS_PORT', 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD');

    // Publisher para eventos de geofence
    this.publisher = new Redis({ host, port, password });
    this.publisher.on('error', (err) => {
      this.logger.error('Redis publisher error:', err);
    });

    // State manager para rastreamento de estado
    this.stateManager = new Redis({ host, port, password });
    this.stateManager.on('error', (err) => {
      this.logger.error('Redis state manager error:', err);
    });

    // Carregar todas as geocercas ativas em cache
    await this.loadGeofencesCache();

    // Registrar como handler de eventos Redis
    this.redisSubscriber.setEventHandler(this);

    this.logger.log('GeofenceDetectionService initialized and registered as Redis event handler');
  }

  async onModuleDestroy() {
    if (this.publisher) {
      await this.publisher.quit();
    }
    if (this.stateManager) {
      await this.stateManager.quit();
    }
    this.logger.log('GeofenceDetectionService destroyed');
  }

  /**
   * Implementa RedisEventHandler - processa evento de telemetria recebida
   * Detecta entradas/saídas de geocercas
   */
  async onTelemetryReceived(event: TelemetryReceivedEvent): Promise<void> {
    const startTime = Date.now();

    try {
      const deviceId = Number(event.device_id);
      
      // Payload pode estar em event.lat/event.lon ou event.data.lat/event.data.lon
      const lat = (event as any).lat || (event as any).data?.lat;
      const lon = (event as any).lon || (event as any).data?.lon;
      const timestamp = new Date(event.timestamp);

      if (!lat || !lon) {
        this.logger.debug(`Telemetry event without valid coordinates: device ${deviceId}`);
        return;
      }

      // Buscar vehicle_id do device (com cache)
      const vehicleId = await this.getVehicleIdFromDevice(deviceId);
      if (!vehicleId) {
        this.logger.warn(`Device ${deviceId} not associated with a vehicle`);
        return;
      }

      // Detectar intersecções com geocercas
      const results = await this.detectGeofenceIntersections(
        vehicleId,
        lat,
        lon,
        timestamp,
      );

      const elapsed = Date.now() - startTime;
      if (elapsed > 50) {
        this.logger.warn(
          `Geofence detection took ${elapsed}ms (threshold: 50ms) for ${results.length} geofences`,
        );
      }

      // Processar cada resultado
      for (const result of results) {
        await this.processGeofenceTransition(result, deviceId);
      }

      this.logger.debug(
        `Processed ${results.length} geofence checks for vehicle ${vehicleId} in ${elapsed}ms`,
      );
    } catch (error) {
      this.logger.error('Error processing telemetry for geofence detection:', error);
    }
  }

  // Implementar métodos vazios do RedisEventHandler
  async onDeviceConnected() {}
  async onDeviceDisconnected() {}
  async onDeviceRegistered() {}

  /**
   * Detecta quais geocercas contêm a posição atual usando PostGIS ST_Within
   * Performance target: <50ms mesmo com 20+ geocercas
   */
  private async detectGeofenceIntersections(
    vehicleId: number,
    lat: number,
    lon: number,
    timestamp: Date,
  ): Promise<GeofenceDetectionResult[]> {
    const results: GeofenceDetectionResult[] = [];
    const queryStart = Date.now();

    // Query PostGIS ST_Within para encontrar geocercas que contêm o ponto
    // Usa ST_Within (ponto dentro de geometry) + índice spatial para performance
    const query = `
      SELECT 
        g.id,
        g.name,
        g.trigger_on,
        g.active_hours,
        g.vehicle_ids,
        ST_Contains(g.geometry, ST_SetSRID(ST_Point($1, $2), 4326)) as is_inside
      FROM geofences g
      WHERE g.status = 'active'
        AND ST_DWithin(g.geometry, ST_SetSRID(ST_Point($1, $2), 4326), 0.1)
    `;

    try {
      const geofencesInRange = await this.dataSource.query(query, [lon, lat]);
      
      const queryTime = Date.now() - queryStart;
      if (queryTime > 30) {
        this.logger.warn(`ST_Within query took ${queryTime}ms (target: <30ms)`);
      }

      for (const gf of geofencesInRange) {
        // Verificar se o veículo está filtrado
        if (gf.vehicle_ids && Array.isArray(gf.vehicle_ids)) {
          if (!gf.vehicle_ids.includes(vehicleId)) {
            continue;
          }
        }

        // Verificar se está dentro do horário ativo
        if (gf.active_hours) {
          if (!this.isWithinActiveHours(gf.active_hours, timestamp)) {
            continue;
          }
        }

        // Obter estado anterior
        const previousState = await this.getGeofenceState(vehicleId, gf.id);
        const wasInside = previousState?.isInside ?? false;
        const isInside = gf.is_inside;

        // Detectar transição
        let transitionType: 'ENTRY' | 'EXIT' | null = null;
        if (!wasInside && isInside) {
          transitionType = 'ENTRY';
        } else if (wasInside && !isInside) {
          transitionType = 'EXIT';
        }

        results.push({
          geofenceId: gf.id,
          geofenceName: gf.name,
          vehicleId,
          deviceId: 0, // Será preenchido depois
          isInside,
          previouslyInside: wasInside,
          transitionType,
          position: { lat, lon },
          timestamp,
        });

        // Atualizar estado no Redis
        await this.setGeofenceState(vehicleId, gf.id, isInside);
      }

      return results;
    } catch (error) {
      this.logger.error('Error executing ST_Within query:', error);
      return [];
    }
  }

  /**
   * Processa transição de geofence e publica eventos
   */
  private async processGeofenceTransition(
    result: GeofenceDetectionResult,
    deviceId: number,
  ): Promise<void> {
    result.deviceId = deviceId;

    // Verificar se deve disparar baseado em trigger_on
    const geofence = this.geofenceCache.get(result.geofenceId);
    if (!geofence) {
      return;
    }

    let shouldTrigger = false;
    if (result.transitionType === 'ENTRY' && 
        (geofence.triggerOn === GeofenceTriggerOn.ENTER || 
         geofence.triggerOn === GeofenceTriggerOn.BOTH)) {
      shouldTrigger = true;
    } else if (result.transitionType === 'EXIT' && 
               (geofence.triggerOn === GeofenceTriggerOn.EXIT || 
                geofence.triggerOn === GeofenceTriggerOn.BOTH)) {
      shouldTrigger = true;
    }

    if (!shouldTrigger || !result.transitionType) {
      return;
    }

    // Publicar evento
    const event: GeofenceEvent = {
      geofenceId: result.geofenceId,
      geofenceName: result.geofenceName,
      vehicleId: result.vehicleId,
      deviceId: result.deviceId,
      eventType: result.transitionType,
      position: result.position,
      triggeredAt: result.timestamp.toISOString(),
    };

    const channel = `geofence:${result.transitionType.toLowerCase()}`;
    await this.publisher.publish(channel, JSON.stringify(event));

    // Log estruturado
    this.logger.log(
      `Geofence ${result.transitionType}: vehicle ${result.vehicleId} ` +
      `${result.transitionType === 'ENTRY' ? 'entered' : 'exited'} ` +
      `geofence "${result.geofenceName}" (${result.geofenceId}) ` +
      `at [${result.position.lat}, ${result.position.lon}]`,
    );
  }

  /**
   * Obtém estado anterior do veículo em relação a uma geocerca
   */
  private async getGeofenceState(vehicleId: number, geofenceId: number): Promise<GeofenceState | null> {
    const key = `geofence:${geofenceId}:vehicle:${vehicleId}:state`;
    try {
      const state = await this.stateManager.get(key);
      if (state) {
        return JSON.parse(state);
      }
    } catch (error) {
      this.logger.error(`Error retrieving geofence state from Redis: ${key}`, error);
    }
    return null;
  }

  /**
   * Atualiza estado do veículo em relação a uma geocerca
   */
  private async setGeofenceState(vehicleId: number, geofenceId: number, isInside: boolean): Promise<void> {
    const key = `geofence:${geofenceId}:vehicle:${vehicleId}:state`;
    const state: GeofenceState = {
      geofenceId,
      isInside,
      lastUpdate: Date.now(),
    };
    try {
      await this.stateManager.setex(key, this.STATE_TTL, JSON.stringify(state));
    } catch (error) {
      this.logger.error(`Error setting geofence state in Redis: ${key}`, error);
    }
  }

  /**
   * Verifica se está dentro do horário ativo
   */
  private isWithinActiveHours(activeHours: any, timestamp: Date): boolean {
    if (!activeHours) {
      return true;
    }

    const dayOfWeek = timestamp.getDay(); // 0 = Sunday, 6 = Saturday
    const timeOfDay = timestamp.getHours() * 100 + timestamp.getMinutes();

    // Formato esperado: { monday: { start: "08:00", end: "18:00" }, ... }
    const daysOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
    const dayName = daysOfWeek[dayOfWeek];

    if (!activeHours[dayName]) {
      return false;
    }

    const { start, end } = activeHours[dayName];
    const [startHour, startMin] = start.split(':').map(Number);
    const [endHour, endMin] = end.split(':').map(Number);

    const startTime = startHour * 100 + startMin;
    const endTime = endHour * 100 + endMin;

    if (endTime < startTime) {
      // Horário que atravessa meia-noite
      return timeOfDay >= startTime || timeOfDay < endTime;
    }

    return timeOfDay >= startTime && timeOfDay < endTime;
  }

  /**
   * Carrega todas as geocercas ativas em cache
   */
  private async loadGeofencesCache(): Promise<void> {
    try {
      const geofences = await this.geofenceRepository.find({
        where: { status: GeofenceStatus.ACTIVE },
      });

      this.geofenceCache.clear();
      for (const gf of geofences) {
        this.geofenceCache.set(gf.id, gf);
      }

      this.logger.log(`Loaded ${geofences.length} active geofences into cache`);
    } catch (error) {
      this.logger.error('Error loading geofences cache:', error);
    }
  }

  /**
   * Recarrega cache quando geocerca é criada/atualizada
   */
  async refreshGeofenceCache(geofenceId?: number): Promise<void> {
    if (geofenceId) {
      try {
        const gf = await this.geofenceRepository.findOne({ where: { id: geofenceId } });
        if (gf && gf.status === GeofenceStatus.ACTIVE) {
          this.geofenceCache.set(gf.id, gf);
        } else {
          this.geofenceCache.delete(geofenceId);
        }
      } catch (error) {
        this.logger.error(`Error refreshing geofence ${geofenceId}:`, error);
      }
    } else {
      await this.loadGeofencesCache();
    }
  }

  /**
   * Obtém vehicle_id a partir do device_id com cache de 5 minutos
   * Link: Vehicle.currentDeviceId = Device.id
   */
  private async getVehicleIdFromDevice(deviceId: number): Promise<number | null> {
    try {
      // Verificar cache primeiro
      const cached = this.vehicleCache.get(deviceId);
      if (cached && Date.now() - cached.timestamp < this.VEHICLE_CACHE_TTL) {
        return cached.vehicleId;
      }

      // Query para encontrar vehicle que tem este device como current
      const query = `
        SELECT id FROM vehicles WHERE current_device_id = $1 LIMIT 1
      `;
      const result = await this.dataSource.query(query, [deviceId]);
      const vehicleId = result[0]?.id ?? null;

      // Armazenar em cache
      if (vehicleId) {
        this.vehicleCache.set(deviceId, { vehicleId, timestamp: Date.now() });
      }

      return vehicleId;
    } catch (error) {
      this.logger.error(`Error retrieving vehicle_id for device ${deviceId}:`, error);
      return null;
    }
  }
}
