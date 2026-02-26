import { Test, TestingModule } from '@nestjs/testing';
import { GeofencesResolver } from '../geofences.resolver';
import { GeofencesService } from '../geofences.service';
import { Geofence, GeofenceType, GeofenceTriggerOn, GeofenceStatus } from '../../entities/geofence.entity';

// Mock the decorators and guards
jest.mock('../guards/permission.guard', () => ({
  PermissionGuard: class PermissionGuard {
    canActivate = jest.fn().mockReturnValue(true);
  },
  ReadPermissionGuard: class ReadPermissionGuard {
    canActivate = jest.fn().mockReturnValue(true);
  },
  RequirePermissions: () => jest.fn(),
}));

describe('GeofencesResolver', () => {
  let resolver: GeofencesResolver;
  let service: GeofencesService;

  const mockGeofence: Geofence = {
    id: 1,
    operationId: 1,
    name: 'Test Geofence',
    type: GeofenceType.POLYGON,
    geometry: {
      type: 'Polygon',
      coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
    },
    color: '#FF0000',
    triggerOn: GeofenceTriggerOn.BOTH,
    activeHours: null,
    vehicleIds: null,
    status: GeofenceStatus.ACTIVE,
    createdAt: new Date(),
    updatedAt: new Date(),
    operation: {} as any,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GeofencesResolver,
        {
          provide: GeofencesService,
          useValue: {
            findByOperation: jest.fn().mockResolvedValue([mockGeofence]),
            findOne: jest.fn().mockResolvedValue(mockGeofence),
            create: jest.fn().mockResolvedValue(mockGeofence),
            update: jest.fn().mockResolvedValue({ ...mockGeofence, name: 'Updated' }),
            remove: jest.fn().mockResolvedValue(true),
          },
        },
      ],
    }).compile();

    resolver = module.get<GeofencesResolver>(GeofencesResolver);
    service = module.get<GeofencesService>(GeofencesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('geofences query', () => {
    it('should return array of geofences for an operation', async () => {
      const result = await resolver.getGeofences(1);
      expect(result).toEqual([mockGeofence]);
      expect(service.findByOperation).toHaveBeenCalledWith(1);
    });
  });

  describe('geofence query', () => {
    it('should return a single geofence by id', async () => {
      const result = await resolver.getGeofence(1);
      expect(result).toEqual(mockGeofence);
      expect(service.findOne).toHaveBeenCalledWith(1);
    });
  });

  describe('createGeofence mutation', () => {
    const createInput = {
      operationId: 1 as unknown as number & { __brand: 'ID' },
      name: 'New Geofence',
      type: GeofenceType.POLYGON,
      geometry: {
        type: 'Polygon',
        coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
      },
      color: '#FF0000',
      triggerOn: GeofenceTriggerOn.BOTH,
    };

    it('should create and return a geofence', async () => {
      const result = await resolver.createGeofence(createInput as any);
      expect(result).toEqual(mockGeofence);
      expect(service.create).toHaveBeenCalledWith({
        operationId: 1,
        name: 'New Geofence',
        type: GeofenceType.POLYGON,
        geometry: createInput.geometry,
        color: '#FF0000',
        triggerOn: GeofenceTriggerOn.BOTH,
        activeHours: undefined,
        vehicleIds: undefined,
        status: undefined,
      });
    });
  });

  describe('updateGeofence mutation', () => {
    const updateInput = {
      name: 'Updated Geofence',
      color: '#00FF00',
    };

    it('should update and return a geofence', async () => {
      const result = await resolver.updateGeofence(1, updateInput as any);
      expect(result.name).toEqual('Updated');
      expect(service.update).toHaveBeenCalledWith(1, updateInput);
    });

    it('should only include provided fields in update', async () => {
      const partialInput = { name: 'Only Name' };
      await resolver.updateGeofence(1, partialInput as any);
      expect(service.update).toHaveBeenCalledWith(1, { name: 'Only Name' });
    });
  });

  describe('deleteGeofence mutation', () => {
    it('should delete a geofence and return true', async () => {
      const result = await resolver.deleteGeofence(1);
      expect(result).toBe(true);
      expect(service.remove).toHaveBeenCalledWith(1);
    });
  });
});
