import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { DashboardService } from '../dashboard.service';

// Mock ioredis
const mockRedis = {
  get: jest.fn(),
  setex: jest.fn(),
  quit: jest.fn(),
  on: jest.fn(),
};

jest.mock('ioredis', () => {
  const MockRedis = jest.fn().mockImplementation(() => mockRedis);
  return { __esModule: true, default: MockRedis };
});

describe('DashboardService', () => {
  let service: DashboardService;

  const mockDataSource = {
    query: jest.fn(),
  };

  const mockConfigService = {
    get: jest.fn().mockImplementation((key: string, defaultValue?: unknown) => {
      const config: Record<string, unknown> = {
        REDIS_HOST: 'localhost',
        REDIS_PORT: 6379,
      };
      return config[key] ?? defaultValue;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: DataSource, useValue: mockDataSource },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);

    await service.onModuleInit();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // Helper to mock all 6 queries in order
  function mockAllQueries(overrides: {
    vehicles?: Record<string, string>;
    devices?: Record<string, string>;
    alerts?: Record<string, string>;
    geofences?: Record<string, string>;
    mileage?: Record<string, string>;
    speed?: Record<string, string | null>;
  } = {}) {
    const vehicles = {
      total: '10', online: '7',
      status_active: '8', status_maintenance: '1', status_inactive: '1',
      ...overrides.vehicles,
    };
    const devices = {
      total: '8', online: '6',
      status_pending: '1', status_active: '6', status_suspended: '1', status_decommissioned: '0',
      ...overrides.devices,
    };
    const alerts = {
      status_new: '3', status_seen: '2', status_acknowledged: '1', status_resolved: '5',
      ...overrides.alerts,
    };
    const geofences = { count: '4', ...overrides.geofences };
    const mileage = { total_km: '245.50', ...overrides.mileage };
    const speed = { avg_speed: '42.35', ...overrides.speed };

    mockDataSource.query
      .mockResolvedValueOnce([vehicles])   // getVehicleData
      .mockResolvedValueOnce([devices])    // getDeviceData
      .mockResolvedValueOnce([alerts])     // getAlertData
      .mockResolvedValueOnce([geofences])  // getActiveGeofences
      .mockResolvedValueOnce([mileage])    // getTotalKmToday
      .mockResolvedValueOnce([speed]);     // getAverageSpeed
  }

  describe('getFleetOverview', () => {
    const operationId = 1;

    it('should return fleet overview with correct KPIs', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries();

      const result = await service.getFleetOverview(operationId);

      expect(result).toEqual({
        totalVehicles: 10,
        vehiclesOnline: 7,
        vehiclesOffline: 3,
        vehiclesByStatus: { active: 8, maintenance: 1, inactive: 1 },
        totalDevices: 8,
        devicesOnline: 6,
        devicesOffline: 2,
        devicesByStatus: { pending: 1, active: 6, suspended: 1, decommissioned: 0 },
        activeAlerts: 3, // new(3) only
        alertsByStatus: { newCount: 3, seen: 2, acknowledged: 1, resolved: 5 },
        activeGeofences: 4,
        totalKmToday: 245.5,
        averageSpeed: 42.35,
      });
    });

    it('should cache the result in Redis with TTL 30s', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries();

      await service.getFleetOverview(operationId);

      expect(mockRedis.setex).toHaveBeenCalledWith(
        `fleet-overview:${operationId}`,
        30,
        expect.any(String),
      );

      const cachedData = JSON.parse(mockRedis.setex.mock.calls[0][2]);
      expect(cachedData.totalVehicles).toBe(10);
      expect(cachedData.vehiclesOnline).toBe(7);
    });

    it('should return cached data when available', async () => {
      const cachedOverview = {
        totalVehicles: 15,
        vehiclesOnline: 10,
        vehiclesOffline: 5,
        vehiclesByStatus: { active: 12, maintenance: 2, inactive: 1 },
        totalDevices: 10,
        devicesOnline: 8,
        devicesOffline: 2,
        devicesByStatus: { pending: 0, active: 10, suspended: 0, decommissioned: 0 },
        activeAlerts: 3,
        alertsByStatus: { newCount: 2, seen: 1, acknowledged: 0, resolved: 3 },
        activeGeofences: 5,
        totalKmToday: 300.0,
        averageSpeed: 50.0,
      };
      mockRedis.get.mockResolvedValueOnce(JSON.stringify(cachedOverview));

      const result = await service.getFleetOverview(operationId);

      expect(result).toEqual(cachedOverview);
      expect(mockDataSource.query).not.toHaveBeenCalled();
    });

    it('should proceed without cache on Redis read error', async () => {
      mockRedis.get.mockRejectedValueOnce(new Error('Redis connection lost'));
      mockAllQueries();

      const result = await service.getFleetOverview(operationId);

      expect(result.totalVehicles).toBe(10);
      expect(mockDataSource.query).toHaveBeenCalledTimes(6);
    });

    it('should proceed on Redis write error', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockRedis.setex.mockRejectedValueOnce(new Error('Redis write error'));
      mockAllQueries();

      const result = await service.getFleetOverview(operationId);

      expect(result.totalVehicles).toBe(10);
    });
  });

  describe('vehicle data', () => {
    it('should query vehicles with operation filter and online threshold', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries();

      await service.getFleetOverview(1);

      const firstCall = mockDataSource.query.mock.calls[0];
      expect(firstCall[0]).toContain('vehicles');
      expect(firstCall[0]).toContain('operation_id');
      expect(firstCall[1]).toEqual([1, 5]); // operationId, ONLINE_THRESHOLD_MINUTES
    });

    it('should handle zero vehicles', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries({
        vehicles: {
          total: '0', online: '0',
          status_active: '0', status_maintenance: '0', status_inactive: '0',
        },
      });

      const result = await service.getFleetOverview(1);

      expect(result.totalVehicles).toBe(0);
      expect(result.vehiclesOnline).toBe(0);
      expect(result.vehiclesOffline).toBe(0);
      expect(result.vehiclesByStatus).toEqual({ active: 0, maintenance: 0, inactive: 0 });
    });

    it('should calculate offline as total minus online', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries({ vehicles: { total: '20', online: '8' } });

      const result = await service.getFleetOverview(1);

      expect(result.vehiclesOffline).toBe(12);
    });

    it('should use device last_seen for online detection', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries();

      await service.getFleetOverview(1);

      const vehicleQuery = mockDataSource.query.mock.calls[0][0];
      expect(vehicleQuery).toContain('last_seen');
      expect(vehicleQuery).toContain('make_interval');
    });
  });

  describe('device data', () => {
    it('should count devices linked to operation vehicles', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries();

      await service.getFleetOverview(1);

      const secondCall = mockDataSource.query.mock.calls[1];
      expect(secondCall[0]).toContain('devices');
      expect(secondCall[0]).toContain('vehicles');
      expect(secondCall[1]).toEqual([1, 5]); // operationId, ONLINE_THRESHOLD_MINUTES
    });

    it('should return device status breakdown', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries({
        devices: {
          total: '5', online: '3',
          status_pending: '2', status_active: '2', status_suspended: '1', status_decommissioned: '0',
        },
      });

      const result = await service.getFleetOverview(1);

      expect(result.totalDevices).toBe(5);
      expect(result.devicesOnline).toBe(3);
      expect(result.devicesOffline).toBe(2);
      expect(result.devicesByStatus).toEqual({
        pending: 2, active: 2, suspended: 1, decommissioned: 0,
      });
    });
  });

  describe('alert data', () => {
    it('should count new alerts as active', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries({
        alerts: { status_new: '5', status_seen: '3', status_acknowledged: '2', status_resolved: '10' },
      });

      const result = await service.getFleetOverview(1);

      // active = new (status=new) only
      expect(result.activeAlerts).toBe(5);
    });

    it('should return alert status breakdown', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries({
        alerts: { status_new: '5', status_seen: '3', status_acknowledged: '2', status_resolved: '10' },
      });

      const result = await service.getFleetOverview(1);

      expect(result.alertsByStatus).toEqual({
        newCount: 5, seen: 3, acknowledged: 2, resolved: 10,
      });
    });

    it('should query alert_events joined with vehicles', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries();

      await service.getFleetOverview(1);

      const thirdCall = mockDataSource.query.mock.calls[2];
      expect(thirdCall[0]).toContain('alert_events');
      expect(thirdCall[0]).toContain('vehicles');
      expect(thirdCall[1]).toEqual([1]);
    });
  });

  describe('active geofences', () => {
    it('should count active geofences in operation', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries({ geofences: { count: '6' } });

      const result = await service.getFleetOverview(1);

      expect(result.activeGeofences).toBe(6);

      const fourthCall = mockDataSource.query.mock.calls[3];
      expect(fourthCall[0]).toContain('geofences');
      expect(fourthCall[0]).toContain("status = 'active'");
    });
  });

  describe('total km today', () => {
    it('should sum mileage delta for today', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries({ mileage: { total_km: '1523.75' } });

      const result = await service.getFleetOverview(1);

      expect(result.totalKmToday).toBe(1523.75);

      const fifthCall = mockDataSource.query.mock.calls[4];
      expect(fifthCall[0]).toContain('mileage');
      expect(fifthCall[0]).toContain('CURRENT_DATE');
    });

    it('should return 0 when no mileage data exists', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries({ mileage: { total_km: '0' } });

      const result = await service.getFleetOverview(1);

      expect(result.totalKmToday).toBe(0);
    });
  });

  describe('average speed', () => {
    it('should calculate average from latest telemetry per device', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries({ speed: { avg_speed: '65.789' } });

      const result = await service.getFleetOverview(1);

      expect(result.averageSpeed).toBe(65.79); // Rounded to 2 decimal places

      const sixthCall = mockDataSource.query.mock.calls[5];
      expect(sixthCall[0]).toContain('DISTINCT ON');
      expect(sixthCall[0]).toContain('speed');
    });

    it('should return null when no speed data exists', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries({ speed: { avg_speed: null } });

      const result = await service.getFleetOverview(1);

      expect(result.averageSpeed).toBeNull();
    });
  });

  describe('parallel query execution', () => {
    it('should execute all 6 KPI queries', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries();

      await service.getFleetOverview(1);

      expect(mockDataSource.query).toHaveBeenCalledTimes(6);
    });
  });

  describe('cache key format', () => {
    it('should use operation-specific cache key', async () => {
      mockRedis.get.mockResolvedValueOnce(null);
      mockAllQueries();

      await service.getFleetOverview(42);

      expect(mockRedis.get).toHaveBeenCalledWith('fleet-overview:42');
      expect(mockRedis.setex).toHaveBeenCalledWith(
        'fleet-overview:42',
        30,
        expect.any(String),
      );
    });
  });

  describe('onModuleDestroy', () => {
    it('should disconnect Redis on module destroy', async () => {
      await service.onModuleDestroy();
      expect(mockRedis.quit).toHaveBeenCalled();
    });
  });
});
