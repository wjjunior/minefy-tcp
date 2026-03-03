import { Test, TestingModule } from '@nestjs/testing';
import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from '../../common/rbac/roles.guard';
import { Roles, ROLES_KEY } from '../../common/rbac/roles.decorator';
import { UserRole } from '../../entities/user.entity';
import { JwtPayload } from '../../auth/jwt.strategy';

/**
 * Mock HTTP Execution Context
 */
const createMockHttpExecutionContext = (user: JwtPayload | null): ExecutionContext => {
  return {
    switchToHttp: () => ({
      getRequest: () => ({ user }),
      getResponse: () => ({}),
      getNext: () => jest.fn(),
    }),
    getHandler: () => jest.fn(),
    getClass: () => jest.fn(),
    switchToRpc: () => jest.fn() as any,
    switchToWs: () => jest.fn() as any,
    getType: () => 'http',
    getArgs: () => [],
    getArgByIndex: () => undefined,
  } as unknown as ExecutionContext;
};

/**
 * E2E Tests for Roles and Permissions (MNY-58)
 * 
 * These tests verify:
 * - VIEWER is denied access to ADMIN endpoints
 * - RolesGuard properly enforces role-based access control
 * - Different roles have correct access levels
 */
describe('Roles and Permissions E2E (MNY-58)', () => {
  let app: INestApplication;
  let rolesGuard: RolesGuard;
  let reflector: Reflector;

  // Mock users with different roles
  const mockViewer: JwtPayload = {
    sub: 1,
    tenantId: 1,
    role: UserRole.VIEWER,
    email: 'viewer@test.com',
    type: 'access',
  };

  const mockOperator: JwtPayload = {
    sub: 2,
    tenantId: 1,
    role: UserRole.OPERATOR,
    email: 'operator@test.com',
    type: 'access',
  };

  const mockAdmin: JwtPayload = {
    sub: 3,
    tenantId: 1,
    role: UserRole.ADMIN,
    email: 'admin@test.com',
    type: 'access',
  };

  const mockOwner: JwtPayload = {
    sub: 4,
    tenantId: 1,
    role: UserRole.OWNER,
    email: 'owner@test.com',
    type: 'access',
  };

  const mockSuperAdmin: JwtPayload = {
    sub: 5,
    tenantId: null,
    role: UserRole.SUPER_ADMIN,
    email: 'superadmin@test.com',
    type: 'access',
  };

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        RolesGuard,
        Reflector,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    rolesGuard = moduleRef.get<RolesGuard>(RolesGuard);
    reflector = moduleRef.get<Reflector>(Reflector);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('RolesGuard - HTTP Context', () => {
    it('should allow access when no @Roles() decorator is set', async () => {
      const context = createMockHttpExecutionContext(mockViewer);
      
      // Mock reflector to return no required roles
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should deny VIEWER access to ADMIN-only endpoint', async () => {
      const context = createMockHttpExecutionContext(mockViewer);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.ADMIN]);

      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(false);
    });

    it('should allow ADMIN access to ADMIN-only endpoint', async () => {
      const context = createMockHttpExecutionContext(mockAdmin);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.ADMIN]);

      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should deny OWNER access to ADMIN-only endpoint (exact match required)', async () => {
      const context = createMockHttpExecutionContext(mockOwner);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.ADMIN]);

      // RolesGuard requires exact role match - OWNER is not ADMIN
      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(false);
    });

    it('should allow SUPER_ADMIN access to any endpoint', async () => {
      const context = createMockHttpExecutionContext(mockSuperAdmin);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.ADMIN, UserRole.OWNER]);

      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should deny unauthenticated user access', async () => {
      const context = createMockHttpExecutionContext(null);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.VIEWER]);

      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(false);
    });
  });

  describe('RolesGuard - Multiple Roles', () => {
    it('should allow VIEWER access to VIEWER/OPERATOR endpoint', async () => {
      const context = createMockHttpExecutionContext(mockViewer);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.VIEWER, UserRole.OPERATOR]);

      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should allow OPERATOR access to VIEWER/OPERATOR endpoint', async () => {
      const context = createMockHttpExecutionContext(mockOperator);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.VIEWER, UserRole.OPERATOR]);

      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(true);
    });

    it('should deny ADMIN access to VIEWER/OPERATOR endpoint (exact match required)', async () => {
      const context = createMockHttpExecutionContext(mockAdmin);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.VIEWER, UserRole.OPERATOR]);

      // RolesGuard requires exact role match - ADMIN is neither VIEWER nor OPERATOR
      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(false);
    });
  });

  describe('RolesGuard - Owner Only Endpoints', () => {
    it('should deny VIEWER access to OWNER-only endpoint', async () => {
      const context = createMockHttpExecutionContext(mockViewer);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.OWNER]);

      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(false);
    });

    it('should deny ADMIN access to OWNER-only endpoint', async () => {
      const context = createMockHttpExecutionContext(mockAdmin);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.OWNER]);

      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(false);
    });

    it('should allow OWNER access to OWNER-only endpoint', async () => {
      const context = createMockHttpExecutionContext(mockOwner);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.OWNER]);

      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(true);
    });
  });

  describe('RolesGuard - Super Admin Only Endpoints', () => {
    it('should deny OWNER access to SUPER_ADMIN-only endpoint', async () => {
      const context = createMockHttpExecutionContext(mockOwner);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.SUPER_ADMIN]);

      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(false);
    });

    it('should allow SUPER_ADMIN access to SUPER_ADMIN-only endpoint', async () => {
      const context = createMockHttpExecutionContext(mockSuperAdmin);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.SUPER_ADMIN]);

      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(true);
    });
  });

  describe('Roles Decorator', () => {
    it('should work with Roles decorator applied to class methods', () => {
      // The Roles decorator is tested indirectly through the RolesGuard tests
      // This test verifies the decorator is properly exported and functional
      expect(Roles).toBeDefined();
      expect(ROLES_KEY).toBe('roles');
    });
  });

  describe('Role Hierarchy', () => {
    // The current implementation treats roles as exact matches
    // except for SUPER_ADMIN which bypasses all checks
    // This test documents the current behavior

    it('should verify exact role matching (no implicit hierarchy)', async () => {
      // OPERATOR is higher than VIEWER in the enum, but the guard
      // treats them as distinct - this is the current behavior
      const context = createMockHttpExecutionContext(mockOperator);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.VIEWER]);

      // OPERATOR does not have VIEWER role explicitly
      // Current implementation: requires exact match
      const result = await rolesGuard.canActivate(context);
      
      // This returns false because OPERATOR !== VIEWER
      // If you want hierarchy, you need to include both roles in @Roles()
      expect(result).toBe(false);
    });

    it('should allow SUPER_ADMIN to bypass all role checks', async () => {
      // SUPER_ADMIN is special and always passes
      const context = createMockHttpExecutionContext(mockSuperAdmin);
      
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.OWNER]);

      const result = await rolesGuard.canActivate(context);
      expect(result).toBe(true);
    });
  });

  describe('Common Endpoint Scenarios', () => {
    it('VIEWER should NOT access user creation (ADMIN only)', async () => {
      const context = createMockHttpExecutionContext(mockViewer);
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.ADMIN]);

      expect(await rolesGuard.canActivate(context)).toBe(false);
    });

    it('VIEWER should NOT access tenant deletion (SUPER_ADMIN only)', async () => {
      const context = createMockHttpExecutionContext(mockViewer);
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.SUPER_ADMIN]);

      expect(await rolesGuard.canActivate(context)).toBe(false);
    });

    it('ADMIN should NOT access tenant-wide settings (OWNER only)', async () => {
      const context = createMockHttpExecutionContext(mockAdmin);
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.OWNER]);

      expect(await rolesGuard.canActivate(context)).toBe(false);
    });

    it('VIEWER should access read-only endpoints', async () => {
      const context = createMockHttpExecutionContext(mockViewer);
      jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([UserRole.VIEWER]);

      expect(await rolesGuard.canActivate(context)).toBe(true);
    });

    it('All roles should access public endpoints (no @Roles decorator)', async () => {
      const roles = [mockViewer, mockOperator, mockAdmin, mockOwner];
      
      for (const role of roles) {
        const context = createMockHttpExecutionContext(role);
        jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

        expect(await rolesGuard.canActivate(context)).toBe(true);
      }
    });
  });
});
