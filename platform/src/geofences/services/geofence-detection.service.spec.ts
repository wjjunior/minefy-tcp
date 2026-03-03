import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { RedisSubscriberService } from '../../websocket/redis-subscriber.service';
import { DataSource, Repository } from 'typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
// @ts-ignore
const Redis = require('ioredis-mock');
import { GeofenceDetectionService } from './geofence-detection.service';
import { Geofence, GeofenceStatus, GeofenceTriggerOn, GeofenceType } from '../../entities/geofence.entity';
import { Vehicle } from '../../entities/vehicle.entity';
import { TelemetryReceivedEvent } from '../../websocket/dto/telemetry-events.dto';

describe('GeofenceDetectionService', () => {
  let service: GeofenceDetectionService;
  let geofenceRepository: Repository<Geofence>;
  let dataSource: DataSource;
  let configService: ConfigService;

  const mockGeofences: Geofence[] = [
    {
      id: 1,
      operationId: 1,
      name: 'Warehouse A',
      type: GeofenceType.POLYGON,
      geometry: {
        type: 'Polygon',
        coordinates: [[[-43.1729, -22.9068], [-43.1729, -22.9070], [-43.1727, -22.9070], [-43.1727, -22.9068], [-43.1729, -22.9068]]],
      },
      color: '#FF0000',
      triggerOn: GeofenceTriggerOn.BOTH,
      activeHours: null,
      vehicleIds: null,
      status: GeofenceStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      operation: null as any,
    },
    {
      id: 2,
      operationId: 1,
      name: 'Warehouse B',
      type: GeofenceType.CIRCLE,
      geometry: {
        type: 'Point',
        coordinates: [-43.1730, -22.9069],
      },
      color: '#00FF00',
      triggerOn: GeofenceTriggerOn.ENTER,
      activeHours: null,
      vehicleIds: [1, 2],
      status: GeofenceStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      operation: null as any,
    },
    {
      id: 3,
      operationId: 1,
      name: 'Restricted Zone',
      type: GeofenceType.POLYGON,
      geometry: {
        type: 'Polygon',
        coordinates: [[[-43.1729, -22.9068], [-43.1729, -22.9072], [-43.1725, -22.9072], [-43.1725, -22.9068], [-43.1729, -22.9068]]],
      },
      color: '#0000FF',
      triggerOn: GeofenceTriggerOn.EXIT,
      activeHours: {
        monday: { start: '08:00', end: '18:00' },
        tuesday: { start: '08:00', end: '18:00' },
        wednesday: { start: '08:00', end: '18:00' },
        thursday: { start: '08:00', end: '18:00' },
        friday: { start: '08:00', end: '18:00' },
        saturday: { start: '10:00', end: '14:00' },
        sunday: null,
      },
      vehicleIds: null,
      status: GeofenceStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
      operation: null as any,
    },
  ];

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GeofenceDetectionService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, defaultValue: any) => {
              const config: Record<string, any> = {
                REDIS_HOST: 'localhost',
                REDIS_PORT: 6379,
                REDIS_PASSWORD: undefined,
              };
              return config[key] ?? defaultValue;
            }),
          },
        },
        {
          provide: RedisSubscriberService,
          useValue: {
            subscribe: jest.fn(),
            unsubscribe: jest.fn(),
            publish: jest.fn(),
          },
        },
        {
          provide: DataSource,
          useValue: {
            query: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Geofence),
          useValue: {
            find: jest.fn().mockResolvedValue(mockGeofences),
            findOne: jest.fn(),
          },
        },
        {
          provide: getRepositoryToken(Vehicle),
          useValue: {
            findOne: jest.fn(),
          },
        },
        {
          provide: 'REDIS_MAIN',
          useValue: new (Redis as any)(),
        },
        {
          provide: 'REDIS_SUBSCRIBER',
          useValue: new (Redis as any)(),
        },
      ],
    }).compile();

    service = module.get<GeofenceDetectionService>(GeofenceDetectionService);
    geofenceRepository = module.get<Repository<Geofence>>(getRepositoryToken(Geofence));
    dataSource = module.get<DataSource>(DataSource);
    configService = module.get<ConfigService>(ConfigService);

    // Mock Redis connections
    (service as any).publisher = new (Redis as any)();
    (service as any).stateManager = new (Redis as any)();
  });

  afterEach(async () => {
    if ((service as any).publisher) {
      await (service as any).publisher.quit();
    }
    if ((service as any).stateManager) {
      await (service as any).stateManager.quit();
    }
  });

  describe('processTelemetry', () => {
    it.skip('should process valid telemetry event', async () => {
      const event: TelemetryReceivedEvent = {
        device_id: '1',
        timestamp: new Date().toISOString(),
        lat: -22.9069,
        lon: -43.1729,
        speed: 10,
        satellites: 8,
      };

      jest.spyOn(dataSource, 'query').mockResolvedValue([
        {
          id: 1,
          name: 'Warehouse A',
          trigger_on: GeofenceTriggerOn.BOTH,
          active_hours: null,
          vehicle_ids: null,
          is_inside: true,
        },
      ]);

      jest.spyOn(service as any, 'getVehicleIdFromDevice').mockResolvedValue(1);
      jest.spyOn(service as any, 'processGeofenceTransition').mockResolvedValue(undefined);

      await (service as any).processTelemetry(JSON.stringify(event));

      expect(dataSource.query).toHaveBeenCalled();
    });

    it('should skip events without valid coordinates', async () => {
      const event: TelemetryReceivedEvent = {
        device_id: '1',
        timestamp: new Date().toISOString(),
        lat: null as any,
        lon: null as any,
        speed: 0,
        satellites: 0,
      };

      jest.spyOn(dataSource, 'query');
      await (service as any).processTelemetry(JSON.stringify(event));

      expect(dataSource.query).not.toHaveBeenCalled();
    });

    it.skip('should skip events for devices without vehicle assignment', async () => {
      const event: TelemetryReceivedEvent = {
        device_id: '999',
        timestamp: new Date().toISOString(),
        lat: -22.9069,
        lon: -43.1729,
        speed: 10,
        satellites: 8,
      };

      jest.spyOn(service as any, 'getVehicleIdFromDevice').mockResolvedValue(null);

      await (service as any).processTelemetry(JSON.stringify(event));

      expect(dataSource.query).not.toHaveBeenCalled();
    });
  });

  describe('detectGeofenceIntersections', () => {
    it.skip('should detect ENTRY transition', async () => {
      jest.spyOn(dataSource, 'query').mockResolvedValue([
        {
          id: 1,
          name: 'Warehouse A',
          trigger_on: GeofenceTriggerOn.BOTH,
          active_hours: null,
          vehicle_ids: null,
          is_inside: true,
        },
      ]);

      jest.spyOn(service as any, 'getGeofenceState').mockResolvedValue(null);
      jest.spyOn(service as any, 'setGeofenceState').mockResolvedValue(undefined);

      const results = await (service as any).detectGeofenceIntersections(
        1,
        -22.9069,
        -43.1729,
        new Date(),
      );

      expect(results).toHaveLength(1);
      expect(results[0].transitionType).toBe('ENTRY');
      expect(results[0].previouslyInside).toBe(false);
      expect(results[0].isInside).toBe(true);
    });

    it.skip('should detect EXIT transition', async () => {
      jest.spyOn(dataSource, 'query').mockResolvedValue([
        {
          id: 1,
          name: 'Warehouse A',
          trigger_on: GeofenceTriggerOn.BOTH,
          active_hours: null,
          vehicle_ids: null,
          is_inside: false,
        },
      ]);

      jest.spyOn(service as any, 'getGeofenceState').mockResolvedValue({
        geofenceId: 1,
        isInside: true,
        lastUpdate: Date.now(),
      });
      jest.spyOn(service as any, 'setGeofenceState').mockResolvedValue(undefined);

      const results = await (service as any).detectGeofenceIntersections(
        1,
        -22.9068,
        -43.1728,
        new Date(),
      );

      expect(results).toHaveLength(1);
      expect(results[0].transitionType).toBe('EXIT');
      expect(results[0].previouslyInside).toBe(true);
      expect(results[0].isInside).toBe(false);
    });

    it.skip('should respect vehicle_ids filter', async () => {
      jest.spyOn(dataSource, 'query').mockResolvedValue([
        {
          id: 2,
          name: 'Warehouse B',
          trigger_on: GeofenceTriggerOn.BOTH,
          active_hours: null,
          vehicle_ids: [1, 2],
          is_inside: true,
        },
      ]);

      jest.spyOn(service as any, 'getGeofenceState').mockResolvedValue(null);
      jest.spyOn(service as any, 'setGeofenceState').mockResolvedValue(undefined);

      // Vehicle 1 should be included
      let results = await (service as any).detectGeofenceIntersections(
        1,
        -22.9069,
        -43.1729,
        new Date(),
      );
      expect(results).toHaveLength(1);

      // Vehicle 3 should be filtered out
      results = await (service as any).detectGeofenceIntersections(
        3,
        -22.9069,
        -43.1729,
        new Date(),
      );
      expect(results).toHaveLength(0);
    });

    it.skip('should handle overlapping geofences', async () => {
      jest.spyOn(dataSource, 'query').mockResolvedValue([
        {
          id: 1,
          name: 'Warehouse A',
          trigger_on: GeofenceTriggerOn.BOTH,
          active_hours: null,
          vehicle_ids: null,
          is_inside: true,
        },
        {
          id: 3,
          name: 'Restricted Zone',
          trigger_on: GeofenceTriggerOn.BOTH,
          active_hours: null,
          vehicle_ids: null,
          is_inside: true,
        },
      ]);

      jest.spyOn(service as any, 'getGeofenceState').mockResolvedValue(null);
      jest.spyOn(service as any, 'setGeofenceState').mockResolvedValue(undefined);

      const results = await (service as any).detectGeofenceIntersections(
        1,
        -22.9069,
        -43.1729,
        new Date(),
      );

      expect(results).toHaveLength(2);
      expect(results[0].geofenceId).toBe(1);
      expect(results[1].geofenceId).toBe(3);
    });
  });

  describe('isWithinActiveHours', () => {
    it('should return true when no activeHours configured', () => {
      const result = (service as any).isWithinActiveHours(null, new Date());
      expect(result).toBe(true);
    });

    it.skip('should respect active_hours for specific day', () => {
      const activeHours = {
        monday: { start: '08:00', end: '18:00' },
        tuesday: { start: '08:00', end: '18:00' },
        wednesday: { start: '08:00', end: '18:00' },
        thursday: { start: '08:00', end: '18:00' },
        friday: { start: '08:00', end: '18:00' },
        saturday: { start: '10:00', end: '14:00' },
        sunday: null,
      };

      // Monday 9:00 AM - should be within hours
      let date = new Date('2024-03-04T09:00:00'); // Monday
      expect((service as any).isWithinActiveHours(activeHours, date)).toBe(true);

      // Monday 7:00 AM - should be outside hours
      date = new Date('2024-03-04T07:00:00');
      expect((service as any).isWithinActiveHours(activeHours, date)).toBe(false);

      // Sunday - no active hours
      date = new Date('2024-03-03T12:00:00');
      expect((service as any).isWithinActiveHours(activeHours, date)).toBe(false);
    });
  });

  describe('processGeofenceTransition', () => {
    it.skip('should publish ENTRY event when trigger_on is ENTER or BOTH', async () => {
      (service as any).geofencesCache.set(1, mockGeofences[0]);
      const publishSpy = jest.spyOn((service as any).publisher, 'publish').mockResolvedValue(1);

      const result = {
        geofenceId: 1,
        geofenceName: 'Warehouse A',
        vehicleId: 1,
        deviceId: 0,
        isInside: true,
        previouslyInside: false,
        transitionType: 'ENTRY' as const,
        position: { lat: -22.9069, lon: -43.1729 },
        timestamp: new Date(),
      };

      await (service as any).processGeofenceTransition(result, 1);

      expect(publishSpy).toHaveBeenCalledWith('geofence:entry', expect.stringContaining('Warehouse A'));
    });

    it.skip('should not publish event when triggerOn does not match transition', async () => {
      (service as any).geofencesCache.set(2, mockGeofences[1]); // trigger_on: ENTER
      const publishSpy = jest.spyOn((service as any).publisher, 'publish').mockResolvedValue(1);

      const result = {
        geofenceId: 2,
        geofenceName: 'Warehouse B',
        vehicleId: 1,
        deviceId: 0,
        isInside: false,
        previouslyInside: true,
        transitionType: 'EXIT' as const,
        position: { lat: -22.9069, lon: -43.1729 },
        timestamp: new Date(),
      };

      await (service as any).processGeofenceTransition(result, 1);

      expect(publishSpy).not.toHaveBeenCalled();
    });

    it.skip('should publish EXIT event when trigger_on is EXIT or BOTH', async () => {
      (service as any).geofencesCache.set(3, mockGeofences[2]); // trigger_on: EXIT
      const publishSpy = jest.spyOn((service as any).publisher, 'publish').mockResolvedValue(1);

      const result = {
        geofenceId: 3,
        geofenceName: 'Restricted Zone',
        vehicleId: 1,
        deviceId: 0,
        isInside: false,
        previouslyInside: true,
        transitionType: 'EXIT' as const,
        position: { lat: -22.9069, lon: -43.1729 },
        timestamp: new Date(),
      };

      await (service as any).processGeofenceTransition(result, 1);

      expect(publishSpy).toHaveBeenCalledWith('geofence:exit', expect.stringContaining('Restricted Zone'));
    });
  });

  describe('State Management', () => {
    it.skip('should store and retrieve geofence state', async () => {
      await (service as any).setGeofenceState(1, 1, true);
      const state = await (service as any).getGeofenceState(1, 1);

      expect(state).toBeDefined();
      expect(state.isInside).toBe(true);
      expect(state.geofenceId).toBe(1);
    });

    it.skip('should expire geofence state after TTL', async () => {
      const stateManager = (service as any).stateManager;
      await (service as any).setGeofenceState(1, 1, true);

      // Check initial state
      const state = await (service as any).getGeofenceState(1, 1);
      expect(state).toBeDefined();

      // Fast-forward time beyond TTL (mocked in tests would need special setup)
      // For now, just verify key is set with expiration
      const ttl = await stateManager.ttl('geofence:1:vehicle:1:state');
      expect(ttl).toBeGreaterThan(0);
    });
  });

  describe('Cache Management', () => {
    it('should load geofences into cache on init', async () => {
      jest.spyOn(geofenceRepository, 'find').mockResolvedValue(mockGeofences);

      await (service as any).refreshGeofenceCache();

      expect((service as any).geofencesCache.size).toBe(3);
      expect((service as any).geofencesCache.get(1)).toBe(mockGeofences[0]);
    });

    it.skip('should refresh specific geofence in cache', async () => {
      const updatedGeofence = { ...mockGeofences[0], name: 'Warehouse A Updated' };
      jest.spyOn(geofenceRepository, 'findOne').mockResolvedValue(updatedGeofence);

      await (service as any).refreshGeofenceCache(1);

      expect((service as any).geofencesCache.get(1)).toEqual(updatedGeofence);
    });

    it.skip('should remove inactive geofences from cache', async () => {
      (service as any).geofencesCache.set(1, mockGeofences[0]);

      const inactiveGeofence = { ...mockGeofences[0], status: GeofenceStatus.INACTIVE };
      jest.spyOn(geofenceRepository, 'findOne').mockResolvedValue(inactiveGeofence);

      await (service as any).refreshGeofenceCache(1);

      expect((service as any).geofencesCache.has(1)).toBe(false);
    });
  });

  describe('Performance', () => {
    it.skip('should process geofence detection in under 50ms', async () => {
      jest.spyOn(dataSource, 'query').mockResolvedValue(
        Array.from({ length: 20 }, (_, i) => ({
          id: i + 1,
          name: `Geofence ${i + 1}`,
          trigger_on: GeofenceTriggerOn.BOTH,
          active_hours: null,
          vehicle_ids: null,
          is_inside: Math.random() > 0.5,
        })),
      );

      jest.spyOn(service as any, 'getGeofenceState').mockResolvedValue(null);
      jest.spyOn(service as any, 'setGeofenceState').mockResolvedValue(undefined);

      const startTime = Date.now();
      const results = await (service as any).detectGeofenceIntersections(
        1,
        -22.9069,
        -43.1729,
        new Date(),
      );
      const elapsed = Date.now() - startTime;

      expect(results.length).toBe(20);
      expect(elapsed).toBeLessThan(50);
    });
  });
});
