//@ts-nocheck
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { GeofencesService } from '../geofences.service';
import { Geofence, GeofenceType, GeofenceTriggerOn, GeofenceStatus } from '../../entities/geofence.entity';
import { Operation, OperationStatus, OperationType } from '../../entities/operation.entity';
import { TenantContext } from '../../common/tenant/tenant.context';
import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';

describe('GeofencesService', () => {
  let service: GeofencesService;
  let geofenceRepo: Repository<Geofence>;
  let opRepo: Repository<Operation>;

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
    deletedAt: null,
    operation: {
      id: 1,
      tenantId: 1,
      name: 'Test Operation',
      contractId: null,
      type: OperationType.MINING,
      address: null,
      centerPoint: null,
      area: null,
      timezone: 'America/Sao_Paulo',
      status: OperationStatus.ACTIVE,
      settings: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      tenant: {} as any,
      contract: null,
      users: [],
      vehicles: [],
      geofences: [],
      alertRules: [],
      webhooks: [],
      emailTemplates: [],
    },
  };

  const mockOperation: Operation = {
    id: 1,
    tenantId: 1,
    name: 'Test Operation',
    contractId: null,
    type: OperationType.MINING,
    address: null,
    centerPoint: null,
    area: null,
    timezone: 'America/Sao_Paulo',
    status: OperationStatus.ACTIVE,
    settings: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    tenant: {} as any,
    contract: null,
    users: [],
    vehicles: [],
    geofences: [],
    alertRules: [],
    webhooks: [],
    emailTemplates: [],
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GeofencesService,
        {
          provide: getRepositoryToken(Geofence),
          useValue: {
            create: jest.fn().mockReturnValue(mockGeofence),
            save: jest.fn().mockResolvedValue(mockGeofence),
            find: jest.fn().mockResolvedValue([mockGeofence]),
            findOne: jest.fn().mockResolvedValue(mockGeofence),
            remove: jest.fn().mockResolvedValue(undefined),
          },
        },
        {
          provide: getRepositoryToken(Operation),
          useValue: {
            findOne: jest.fn().mockResolvedValue(mockOperation),
          },
        },
      ],
    }).compile();

    service = module.get<GeofencesService>(GeofencesService);
    geofenceRepo = module.get<Repository<Geofence>>(getRepositoryToken(Geofence));
    opRepo = module.get<Repository<Operation>>(getRepositoryToken(Operation));

    // Mock TenantContext
    jest.spyOn(TenantContext, 'isSuperAdmin').mockReturnValue(false);
    jest.spyOn(TenantContext, 'getTenantId').mockReturnValue(1);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const createDto = {
      operationId: 1,
      name: 'Test Geofence',
      type: GeofenceType.POLYGON,
      geometry: {
        type: 'Polygon',
        coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
      },
      color: '#FF0000',
      triggerOn: GeofenceTriggerOn.BOTH,
      activeHours: undefined,
      vehicleIds: undefined,
      status: GeofenceStatus.ACTIVE,
    };

    it('should create a geofence successfully', async () => {
      const result = await service.create(createDto);
      expect(result).toEqual(mockGeofence);
      expect(geofenceRepo.save).toHaveBeenCalled();
    });

    it('should throw NotFoundException when operation does not exist', async () => {
      jest.spyOn(opRepo, 'findOne').mockResolvedValueOnce(null);
      await expect(service.create(createDto)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when operation belongs to different tenant', async () => {
      jest.spyOn(opRepo, 'findOne').mockResolvedValueOnce({
        ...mockOperation,
        tenantId: 2,
      });
      await expect(service.create(createDto)).rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for invalid geometry', async () => {
      await expect(
        service.create({
          ...createDto,
          geometry: { invalid: true } as any,
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid hex color', async () => {
      await expect(
        service.create({
          ...createDto,
          color: 'invalid',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('findByOperation', () => {
    it('should return geofences for an operation', async () => {
      const result = await service.findByOperation(1);
      expect(result).toEqual([mockGeofence]);
    });

    it('should throw NotFoundException when operation does not exist', async () => {
      jest.spyOn(opRepo, 'findOne').mockResolvedValueOnce(null);
      await expect(service.findByOperation(1)).rejects.toThrow(NotFoundException);
    });
  });

  describe('findOne', () => {
    it('should return a geofence by id', async () => {
      const result = await service.findOne(1);
      expect(result).toEqual(mockGeofence);
    });

    it('should throw NotFoundException when geofence does not exist', async () => {
      jest.spyOn(geofenceRepo, 'findOne').mockResolvedValueOnce(null);
      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException when geofence belongs to different tenant', async () => {
      jest.spyOn(geofenceRepo, 'findOne').mockResolvedValueOnce({
        ...mockGeofence,
        operation: { ...mockOperation, tenantId: 2 },
      });
      await expect(service.findOne(1)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('update', () => {
    const updateDto = {
      name: 'Updated Geofence',
      color: '#00FF00',
    };

    it('should update a geofence successfully', async () => {
      jest.spyOn(geofenceRepo, 'save').mockResolvedValueOnce({
        ...mockGeofence,
        ...updateDto,
      });
      const result = await service.update(1, updateDto);
      expect(result.name).toEqual(updateDto.name);
    });

    it('should throw NotFoundException when geofence does not exist', async () => {
      jest.spyOn(geofenceRepo, 'findOne').mockResolvedValueOnce(null);
      await expect(service.update(999, updateDto)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid geometry', async () => {
      await expect(
        service.update(1, { geometry: { invalid: true } as any }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid hex color', async () => {
      await expect(service.update(1, { color: 'invalid' })).rejects.toThrow(BadRequestException);
    });
  });

  describe('remove', () => {
    it('should delete a geofence successfully', async () => {
      const result = await service.remove(1);
      expect(result).toBe(true);
      expect(geofenceRepo.remove).toHaveBeenCalled();
    });

    it('should throw NotFoundException when geofence does not exist', async () => {
      jest.spyOn(geofenceRepo, 'findOne').mockResolvedValueOnce(null);
      await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    });
  });
});
