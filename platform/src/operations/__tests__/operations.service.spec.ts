import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { OperationsService } from '../operations.service';
import { Operation, OperationType, OperationStatus } from '../../entities/operation.entity';
import { Vehicle } from '../../entities/vehicle.entity';
import { UserRole } from '../../entities/user.entity';
import { BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { JwtPayload } from '../../auth/jwt.strategy';

// Mock TenantContext
jest.mock('../../common/tenant/tenant.context', () => ({
  TenantContext: {
    isSuperAdmin: jest.fn().mockReturnValue(false),
    getTenantId: jest.fn().mockReturnValue(1),
    getRole: jest.fn().mockReturnValue('admin'),
    getUserId: jest.fn().mockReturnValue(1),
    get: jest.fn().mockReturnValue({ tenantId: 1, role: 'admin', userId: 1 }),
  },
}));

describe('OperationsService', () => {
  let service: OperationsService;
  let operationRepo: jest.Mocked<Repository<Operation>>;
  let vehicleRepo: jest.Mocked<Repository<Vehicle>>;

  const mockOperation: Operation = {
    id: 1,
    tenantId: 1,
    contractId: null,
    name: 'Test Operation',
    type: OperationType.MINING,
    address: 'Test Address',
    centerPoint: { type: 'Point', coordinates: [-46.6333, -23.5505] },
    area: { type: 'Polygon', coordinates: [[[-46.6333, -23.5505], [-46.6334, -23.5505], [-46.6334, -23.5506], [-46.6333, -23.5506], [-46.6333, -23.5505]]] },
    timezone: 'America/Sao_Paulo',
    status: OperationStatus.ACTIVE,
    settings: {},
    createdAt: new Date(),
    updatedAt: new Date(),
    tenant: {} as any,
    contract: null,
    users: [],
    vehicles: [],
    geofences: [],
    alertRules: [],
    deletedAt: null,
    webhooks: [],
    emailTemplates: [],
  };

  beforeEach(async () => {
    operationRepo = {
      create: jest.fn().mockReturnValue({ ...mockOperation }),
      save: jest.fn().mockImplementation((op) => Promise.resolve({ ...mockOperation, ...op })),
      findOne: jest.fn().mockResolvedValue(mockOperation),
      find: jest.fn().mockResolvedValue([mockOperation]),
      createQueryBuilder: jest.fn().mockReturnValue({
        andWhere: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn().mockResolvedValue([mockOperation]),
      }),
      count: jest.fn().mockResolvedValue(0),
    } as any;

    vehicleRepo = {
      find: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
    } as any;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OperationsService,
        {
          provide: getRepositoryToken(Operation),
          useValue: operationRepo,
        },
        {
          provide: getRepositoryToken(Vehicle),
          useValue: vehicleRepo,
        },
      ],
    }).compile();

    service = module.get<OperationsService>(OperationsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('create', () => {
    const mockCaller: JwtPayload = { sub: 1, tenantId: 1, role: UserRole.ADMIN, email: 'test@test.com', type: 'access' };

    it('should create an operation with valid data', async () => {
      const dto = {
        name: 'New Operation',
        type: OperationType.MINING,
        timezone: 'America/Sao_Paulo',
      };

      const result = await service.create(dto, mockCaller);
      expect(result).toBeDefined();
      expect(operationRepo.create).toHaveBeenCalled();
      expect(operationRepo.save).toHaveBeenCalled();
    });

    it('should throw ForbiddenException when tenantId is missing', async () => {
      const dto = {
        name: 'New Operation',
        type: OperationType.MINING,
        timezone: 'America/Sao_Paulo',
      };

      await expect(service.create(dto, { ...mockCaller, tenantId: null }))
        .rejects.toThrow(ForbiddenException);
    });

    it('should throw BadRequestException for invalid timezone format', async () => {
      const dto = {
        name: 'New Operation',
        type: OperationType.MINING,
        timezone: 'InvalidTimezoneWithoutSlash',
      };

      await expect(service.create(dto, mockCaller))
        .rejects.toThrow(BadRequestException);
    });

    it('should accept valid IANA timezones', async () => {
      const timezones = ['America/Sao_Paulo', 'America/New_York', 'Europe/London', 'Asia/Tokyo'];

      for (const tz of timezones) {
        const dto = {
          name: 'New Operation',
          type: OperationType.MINING,
          timezone: tz,
        };

        operationRepo.save.mockResolvedValueOnce({ ...mockOperation, timezone: tz });
        const result = await service.create(dto, mockCaller);
        expect(result.timezone).toBe(tz);
      }
    });

    // Regression guard: previously the resolver held a hardcoded ~60-zone
    // allow-list that rejected legitimate IANA zones (e.g. every non-capital
    // Brazilian state zone). Validation now flows through
    // OperationsService.isValidTimezone which uses Intl.DateTimeFormat, so
    // any real IANA zone must be accepted on the create path.
    it('should accept IANA timezones that were missing from the legacy allow-list', async () => {
      const rareButValid = [
        'America/Porto_Velho',
        'America/Boa_Vista',
        'America/Recife',
        'America/Manaus',
      ];

      for (const tz of rareButValid) {
        expect(service.isValidTimezone(tz)).toBe(true);

        const dto = {
          name: 'New Operation',
          type: OperationType.MINING,
          timezone: tz,
        };
        operationRepo.save.mockResolvedValueOnce({ ...mockOperation, timezone: tz });
        const result = await service.create(dto, mockCaller);
        expect(result.timezone).toBe(tz);
      }
    });

    it('should throw BadRequestException for invalid GeoJSON Point', async () => {
      const dto = {
        name: 'New Operation',
        type: OperationType.MINING,
        timezone: 'America/Sao_Paulo',
        centerPoint: { type: 'Invalid', coordinates: [] } as any,
      };

      await expect(service.create(dto, mockCaller))
        .rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid GeoJSON Polygon', async () => {
      const dto = {
        name: 'New Operation',
        type: OperationType.MINING,
        timezone: 'America/Sao_Paulo',
        area: { type: 'Invalid', coordinates: [] } as any,
      };

      await expect(service.create(dto, mockCaller))
        .rejects.toThrow(BadRequestException);
    });

    it('should accept valid GeoJSON Point', async () => {
      const dto = {
        name: 'New Operation',
        type: OperationType.MINING,
        timezone: 'America/Sao_Paulo',
        centerPoint: { type: 'Point' as const, coordinates: [-46.6333, -23.5505] as [number, number] },
      };

      operationRepo.save.mockResolvedValueOnce({ ...mockOperation, centerPoint: dto.centerPoint });
      const result = await service.create(dto, mockCaller);
      expect(result.centerPoint).toEqual(dto.centerPoint);
    });
  });

  describe('findAll', () => {
    it('should return operations for the tenant', async () => {
      const result = await service.findAll({});
      expect(result).toEqual([mockOperation]);
    });

    it('should filter by name when provided', async () => {
      await service.findAll({ name: 'Test' });
      expect(operationRepo.createQueryBuilder).toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return an operation by id', async () => {
      const result = await service.findOne(1);
      expect(result).toEqual(mockOperation);
    });

    it('should throw NotFoundException for non-existent operation', async () => {
      operationRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException for inactive (soft deleted) operation', async () => {
      operationRepo.findOne.mockResolvedValueOnce({ ...mockOperation, status: OperationStatus.INACTIVE });
      await expect(service.findOne(1)).rejects.toThrow(NotFoundException);
    });

    it('should throw ForbiddenException for operation from different tenant', async () => {
      operationRepo.findOne.mockResolvedValueOnce({ ...mockOperation, tenantId: 999 });
      await expect(service.findOne(1)).rejects.toThrow(ForbiddenException);
    });
  });

  describe('update', () => {
    it('should update an operation', async () => {
      const updateData = { name: 'Updated Name' };
      operationRepo.save.mockResolvedValueOnce({ ...mockOperation, name: 'Updated Name' });
      
      const result = await service.update(1, updateData);
      expect(result.name).toBe('Updated Name');
    });

    it('should throw NotFoundException for non-existent operation', async () => {
      operationRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.update(999, { name: 'Test' })).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException for inactive operation', async () => {
      operationRepo.findOne.mockResolvedValueOnce({ ...mockOperation, status: OperationStatus.INACTIVE });
      await expect(service.update(1, { name: 'Test' })).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException for invalid timezone format in update', async () => {
      await expect(service.update(1, { timezone: 'InvalidTimezoneWithoutSlash' }))
        .rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException for invalid centerPoint in update', async () => {
      await expect(service.update(1, { centerPoint: { type: 'Invalid' } as any }))
        .rejects.toThrow(BadRequestException);
    });
  });

  describe('remove (soft delete)', () => {
    it('should soft delete an operation', async () => {
      vehicleRepo.count.mockResolvedValueOnce(0);
      const inactiveOp = { ...mockOperation, status: OperationStatus.INACTIVE };
      operationRepo.save.mockResolvedValueOnce(inactiveOp);
      
      const result = await service.remove(1);
      expect(result).toBe(true);
      expect(operationRepo.save).toHaveBeenCalledWith(expect.objectContaining({ status: OperationStatus.INACTIVE }));
    });

    it('should throw NotFoundException for non-existent operation', async () => {
      operationRepo.findOne.mockResolvedValueOnce(null);
      await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    });

    it('should throw NotFoundException for already deleted operation', async () => {
      operationRepo.findOne.mockResolvedValue({ ...mockOperation, status: OperationStatus.INACTIVE });
      await expect(service.remove(1)).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException if operation has active vehicles', async () => {
      operationRepo.findOne.mockResolvedValue({ ...mockOperation, status: OperationStatus.ACTIVE });
      vehicleRepo.count.mockResolvedValueOnce(3);
      await expect(service.remove(1)).rejects.toThrow(BadRequestException);
    });

    it('should throw ForbiddenException for operation from different tenant', async () => {
      operationRepo.findOne.mockResolvedValue({ ...mockOperation, status: OperationStatus.ACTIVE, tenantId: 999 });
      await expect(service.remove(1)).rejects.toThrow(ForbiddenException);
    });
  });
});
