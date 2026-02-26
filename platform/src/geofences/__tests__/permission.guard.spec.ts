import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';
import { PermissionGuard, ReadPermissionGuard, RequirePermissions } from '../guards/permission.guard';
import { Permission } from '../../common/rbac/permissions';
import { UserRole } from '../../entities/user.entity';
import { JwtPayload } from '../../auth/jwt.strategy';

// Mock GqlExecutionContext
jest.mock('@nestjs/graphql', () => ({
  ...jest.requireActual('@nestjs/graphql'),
  GqlExecutionContext: {
    create: jest.fn(),
  },
}));

describe('PermissionGuard', () => {
  let guard: PermissionGuard;
  let reflector: Reflector;

  const createMockContext = (user?: Partial<JwtPayload>): ExecutionContext => {
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue({ user }),
      }),
    } as unknown as ExecutionContext;
  };

  const createMockGqlContext = (user?: JwtPayload) => {
    return {
      getContext: jest.fn().mockReturnValue({
        req: { user },
      }),
    };
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PermissionGuard,
        {
          provide: Reflector,
          useValue: {
            getAllAndOverride: jest.fn().mockReturnValue([]),
          },
        },
      ],
    }).compile();

    guard = module.get<PermissionGuard>(PermissionGuard);
    reflector = module.get<Reflector>(Reflector);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('canActivate', () => {
    it('should allow super_admin', () => {
      const user: JwtPayload = {
        sub: 1,
        email: 'admin@test.com',
        role: UserRole.SUPER_ADMIN,
        tenantId: 1,
        type: 'access',
      };
      (GqlExecutionContext.create as jest.Mock).mockReturnValue(createMockGqlContext(user));
      const context = createMockContext(user);
      expect(guard.canActivate(context)).toBe(true);
    });

    it('should allow owner', () => {
      const user: JwtPayload = {
        sub: 1,
        email: 'owner@test.com',
        role: UserRole.OWNER,
        tenantId: 1,
        type: 'access',
      };
      (GqlExecutionContext.create as jest.Mock).mockReturnValue(createMockGqlContext(user));
      const context = createMockContext(user);
      expect(guard.canActivate(context)).toBe(true);
    });

    it('should allow admin', () => {
      const user: JwtPayload = {
        sub: 1,
        email: 'admin@test.com',
        role: UserRole.ADMIN,
        tenantId: 1,
        type: 'access',
      };
      (GqlExecutionContext.create as jest.Mock).mockReturnValue(createMockGqlContext(user));
      const context = createMockContext(user);
      expect(guard.canActivate(context)).toBe(true);
    });

    it('should deny operator', () => {
      const user: JwtPayload = {
        sub: 1,
        email: 'operator@test.com',
        role: UserRole.OPERATOR,
        tenantId: 1,
        type: 'access',
      };
      (GqlExecutionContext.create as jest.Mock).mockReturnValue(createMockGqlContext(user));
      const context = createMockContext(user);
      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('should deny viewer', () => {
      const user: JwtPayload = {
        sub: 1,
        email: 'viewer@test.com',
        role: UserRole.VIEWER,
        tenantId: 1,
        type: 'access',
      };
      (GqlExecutionContext.create as jest.Mock).mockReturnValue(createMockGqlContext(user));
      const context = createMockContext(user);
      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('should deny unauthenticated', () => {
      (GqlExecutionContext.create as jest.Mock).mockReturnValue(createMockGqlContext(undefined));
      const context = createMockContext(undefined);
      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('should check specific permissions when defined', () => {
      const user: JwtPayload = {
        sub: 1,
        email: 'admin@test.com',
        role: UserRole.ADMIN,
        tenantId: 1,
        type: 'access',
      };
      (GqlExecutionContext.create as jest.Mock).mockReturnValue(createMockGqlContext(user));
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Permission.GEOFENCE_CREATE]);
      const context = createMockContext(user);
      expect(guard.canActivate(context)).toBe(true);
    });

    it('should deny when user lacks required permissions', () => {
      const user: JwtPayload = {
        sub: 1,
        email: 'viewer@test.com',
        role: UserRole.VIEWER,
        tenantId: 1,
        type: 'access',
      };
      (GqlExecutionContext.create as jest.Mock).mockReturnValue(createMockGqlContext(user));
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Permission.GEOFENCE_CREATE]);
      const context = createMockContext(user);
      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });
  });

  describe('RequirePermissions decorator', () => {
    it('should define metadata on method', () => {
      const decorator = RequirePermissions(Permission.GEOFENCE_CREATE, Permission.GEOFENCE_UPDATE);
      const target = {};
      const propertyKey = 'testMethod';
      const descriptor = { value: jest.fn() };
      
      decorator(target, propertyKey, descriptor);
      
      expect(Reflect.getMetadata('permissions', descriptor.value)).toEqual([
        Permission.GEOFENCE_CREATE,
        Permission.GEOFENCE_UPDATE,
      ]);
    });
  });
});

describe('ReadPermissionGuard', () => {
  let guard: ReadPermissionGuard;

  const createMockGqlContext = (user?: JwtPayload) => {
    return {
      getContext: jest.fn().mockReturnValue({
        req: { user },
      }),
    };
  };

  const createMockContext = (user?: JwtPayload): ExecutionContext => {
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: jest.fn().mockReturnValue({
        getRequest: jest.fn().mockReturnValue({ user }),
      }),
    } as unknown as ExecutionContext;
  };

  beforeEach(() => {
    guard = new ReadPermissionGuard();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should allow all authenticated roles', () => {
    const roles = [UserRole.SUPER_ADMIN, UserRole.OWNER, UserRole.ADMIN, UserRole.OPERATOR, UserRole.VIEWER];
    
    roles.forEach((role) => {
      const user: JwtPayload = {
        sub: 1,
        email: `${role}@test.com`,
        role: role as UserRole,
        tenantId: 1,
        type: 'access',
      };
      (GqlExecutionContext.create as jest.Mock).mockReturnValue(createMockGqlContext(user));
      const context = createMockContext(user);
      expect(guard.canActivate(context)).toBe(true);
    });
  });

  it('should deny unauthenticated', () => {
    (GqlExecutionContext.create as jest.Mock).mockReturnValue(createMockGqlContext(undefined));
    const context = createMockContext(undefined);
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });
});
