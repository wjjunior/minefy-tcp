import { Test, TestingModule } from '@nestjs/testing';
import { UsersResolver } from '../users.resolver';
import { UsersService } from '../users.service';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole, UserStatus } from '../../entities/user.entity';
import { Tenant } from '../../entities/tenant.entity';
import { Operation } from '../../entities/operation.entity';
import { JwtPayload } from '../../auth/jwt.strategy';

// Mock decorators and guards
jest.mock('../../common/rbac/roles.decorator', () => ({
  Roles: () => jest.fn(),
}));

jest.mock('../../auth/decorators/current-user.decorator', () => ({
  CurrentUser: () => jest.fn().mockImplementation((_, ctx) => {
    const req = ctx?.req || { user: { sub: 1, tenantId: 1, role: "admin" as any } };
    return req.user;
  }),
}));

describe('UsersResolver', () => {
  let resolver: UsersResolver;
  let service: UsersService;
  let userRepo: Repository<User>;
  let tenantRepo: Repository<Tenant>;
  let operationRepo: Repository<Operation>;

  const mockUser: User = {
    id: 1,
    tenantId: 1,
    name: 'Test User',
    email: 'test@example.com',
    passwordHash: 'hashed',
    role: UserRole.ADMIN,
    phone: null,
    avatar: null,
    status: UserStatus.ACTIVE,
    lastLogin: null,
    preferences: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    tenant: undefined as any,
    operations: [],
  };

  const mockTenant: any = {
    id: 1,
    name: 'Test Tenant',
    cnpj: '12345678000195',
    email: 'tenant@test.com',
    phone: '+5511999999999',
    logo: null,
    status: 'active' as any,
    settings: {},
    createdAt: new Date(),
    updatedAt: new Date(),
    contracts: [],
    users: [],
    operations: [],
    devices: [],
  };

  const mockOperation: Operation = {
    id: 1,
    tenantId: 1,
    contractId: null,
    name: 'Test Operation',
    type: 'mining' as any,
    address: null,
    centerPoint: null,
    area: null,
    timezone: 'America/Sao_Paulo',
    status: 'active' as any,
    settings: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    tenant: mockTenant,
    contract: null,
    users: [],
    vehicles: [],
    geofences: [],
    alertRules: [],
  };

  const mockCaller: JwtPayload = {
    sub: 1,
    tenantId: 1,
    role: UserRole.ADMIN,
    email: 'admin@example.com',
    type: 'access',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersResolver,
        {
          provide: UsersService,
          useValue: {
            create: jest.fn().mockResolvedValue(mockUser),
          },
        },
        {
          provide: getRepositoryToken(User),
          useValue: {
            createQueryBuilder: jest.fn().mockReturnValue({
              andWhere: jest.fn().mockReturnThis(),
              leftJoinAndSelect: jest.fn().mockReturnThis(),
              getMany: jest.fn().mockResolvedValue([mockUser]), getOne: jest.fn().mockResolvedValue(mockUser),
            }),
            findOne: jest.fn().mockResolvedValue(mockUser),
            save: jest.fn().mockResolvedValue(mockUser),
            findByIds: jest.fn().mockResolvedValue([mockOperation]),
          },
        },
        {
          provide: getRepositoryToken(Tenant),
          useValue: {
            findOne: jest.fn().mockResolvedValue(mockTenant),
          },
        },
        {
          provide: getRepositoryToken(Operation),
          useValue: {
            findByIds: jest.fn().mockResolvedValue([mockOperation]),
          },
        },
      ],
    }).compile();

    resolver = module.get<UsersResolver>(UsersResolver);
    service = module.get<UsersService>(UsersService);
    userRepo = module.get<Repository<User>>(getRepositoryToken(User));
    tenantRepo = module.get<Repository<Tenant>>(getRepositoryToken(Tenant));
    operationRepo = module.get<Repository<Operation>>(getRepositoryToken(Operation));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('users query', () => {
    it('should return array of users', async () => {
      const result = await resolver.getUsers(undefined, mockCaller);
      expect(result).toEqual([mockUser]);
    });

    it('should apply filter', async () => {
      const filter = { role: UserRole.ADMIN, search: 'test' };
      const qb = userRepo.createQueryBuilder();
      await resolver.getUsers(filter, mockCaller);
      expect(qb.andWhere).toHaveBeenCalled();
    });
  });

  describe('user query', () => {
    it('should return a single user by id', async () => {
      const result = await resolver.getUser(1, mockCaller);
      expect(result).toEqual(mockUser);
      expect(userRepo.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: ['tenant', 'operations'],
      });
    });

    it('should throw if user not found', async () => {
      jest.spyOn(userRepo, 'findOne').mockResolvedValueOnce(null);
      await expect(resolver.getUser(999, mockCaller)).rejects.toThrow('User not found');
    });
  });

  describe('inviteUser mutation', () => {
    const inviteInput = {
      name: 'New User',
      email: 'new@example.com',
      role: UserRole.VIEWER,
    };

    it('should create and return user', async () => {
      const result = await resolver.inviteUser(inviteInput, mockCaller);
      expect(result).toEqual(mockUser);
      expect(service.create).toHaveBeenCalledWith(expect.objectContaining({
        name: 'New User',
        email: 'new@example.com',
        role: UserRole.VIEWER,
      }), mockCaller);
    });
  });

  describe('updateUser mutation', () => {
    const updateInput = { name: 'Updated Name', role: UserRole.OPERATOR };

    it('should update and return user', async () => {
      const result = await resolver.updateUser(1, updateInput, mockCaller);
      expect(result).toEqual(mockUser);
      expect(userRepo.save).toHaveBeenCalled();
    });
  });

  describe('deactivateUser mutation', () => {
    it('should deactivate user', async () => {
      const result = await resolver.deactivateUser(1, mockCaller);
      expect(result.status).toBe(UserStatus.INACTIVE);
      expect(userRepo.save).toHaveBeenCalled();
    });
  });

  describe('assignOperationsToUser mutation', () => {
    const assignInput = { userId: 1, operationIds: [1, 2] };

    it('should assign operations and return user', async () => {
      const result = await resolver.assignOperationsToUser(assignInput, mockCaller);
      expect(result).toEqual(mockUser);
      expect(userRepo.save).toHaveBeenCalled();
    });
  });

  describe('field resolvers', () => {
    describe('tenant', () => {
      it('should return tenant', async () => {
        const result = await resolver.tenant(mockUser);
        expect(result).toEqual(mockTenant);
        expect(tenantRepo.findOne).toHaveBeenCalledWith({ where: { id: 1 } });
      });

      it('should return null when no tenantId', async () => {
        const user = { ...mockUser, tenantId: null };
        const result = await resolver.tenant(user);
        expect(result).toBeNull();
      });
    });

    describe('operations', () => {
      it('should return operations', async () => {
        const user = { ...mockUser, operations: [mockOperation] };
        const result = await resolver.operations(user as any);
        expect(result).toEqual([mockOperation]);
      });

      it('should load operations if not loaded', async () => {
        const user = { ...mockUser, operations: undefined as any };
        jest.spyOn(userRepo, 'findOne').mockResolvedValueOnce({ ...mockUser, operations: [mockOperation] });
        const result = await resolver.operations(user as any);
        expect(result).toEqual([mockOperation]);
      });
    });
  });
});