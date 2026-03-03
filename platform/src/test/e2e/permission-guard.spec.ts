import { Permission, hasPermission, getPermissions } from '../../common/rbac/permissions';
import { UserRole } from '../../entities/user.entity';

/**
 * E2E Tests for Permission-based Access Control (MNY-58)
 * 
 * These tests verify:
 * - Permission utility functions return correct permissions per role
 * - hasPermission correctly checks permissions
 * - getPermissions returns correct permission sets
 */
describe('Permission-based Access Control E2E (MNY-58)', () => {
  describe('Permission Utility Functions', () => {
    it('should return correct permissions for VIEWER', () => {
      const perms = getPermissions(UserRole.VIEWER);
      
      expect(perms).toContain(Permission.OPERATION_READ);
      expect(perms).toContain(Permission.DEVICE_READ);
      expect(perms).toContain(Permission.VEHICLE_READ);
      expect(perms).toContain(Permission.TELEMETRY_READ);
      
      expect(perms).not.toContain(Permission.OPERATION_CREATE);
      expect(perms).not.toContain(Permission.OPERATION_UPDATE);
      expect(perms).not.toContain(Permission.USER_CREATE);
    });

    it('should return correct permissions for OPERATOR', () => {
      const perms = getPermissions(UserRole.OPERATOR);
      
      expect(perms).toContain(Permission.OPERATION_READ);
      expect(perms).toContain(Permission.ALERT_EVENT_ACKNOWLEDGE);
      expect(perms).toContain(Permission.ALERT_EVENT_RESOLVE);
      
      expect(perms).not.toContain(Permission.OPERATION_CREATE);
      expect(perms).not.toContain(Permission.VEHICLE_CREATE);
    });

    it('should return correct permissions for ADMIN', () => {
      const perms = getPermissions(UserRole.ADMIN);
      
      expect(perms).toContain(Permission.USER_CREATE);
      expect(perms).toContain(Permission.OPERATION_CREATE);
      expect(perms).toContain(Permission.VEHICLE_CREATE);
      expect(perms).toContain(Permission.DEVICE_CREATE);
      
      expect(perms).not.toContain(Permission.TENANT_UPDATE);
      expect(perms).not.toContain(Permission.USER_DELETE); // Only OWNER can delete users
    });

    it('should return correct permissions for OWNER', () => {
      const perms = getPermissions(UserRole.OWNER);
      
      expect(perms).toContain(Permission.TENANT_READ);
      expect(perms).toContain(Permission.TENANT_UPDATE);
      expect(perms).toContain(Permission.USER_DELETE);
      
      expect(perms).not.toContain(Permission.TENANT_DELETE); // Only SUPER_ADMIN
    });

    it('should return all permissions for SUPER_ADMIN', () => {
      const perms = getPermissions(UserRole.SUPER_ADMIN);
      
      // SUPER_ADMIN should have ALL permissions
      expect(perms).toContain(Permission.TENANT_CREATE);
      expect(perms).toContain(Permission.TENANT_DELETE);
      expect(perms).toContain(Permission.USER_DELETE);
      expect(perms).toContain(Permission.OPERATION_DELETE);
    });

    it('should correctly check hasPermission for specific actions', () => {
      expect(hasPermission(UserRole.VIEWER, Permission.OPERATION_READ)).toBe(true);
      expect(hasPermission(UserRole.VIEWER, Permission.OPERATION_CREATE)).toBe(false);
      
      expect(hasPermission(UserRole.ADMIN, Permission.USER_CREATE)).toBe(true);
      expect(hasPermission(UserRole.ADMIN, Permission.TENANT_UPDATE)).toBe(false);
      
      expect(hasPermission(UserRole.OWNER, Permission.TENANT_UPDATE)).toBe(true);
      expect(hasPermission(UserRole.OWNER, Permission.TENANT_DELETE)).toBe(false);
      
      expect(hasPermission(UserRole.SUPER_ADMIN, Permission.TENANT_DELETE)).toBe(true);
    });
  });

  describe('Role-based Permission Matrix', () => {
    it('VIEWER should have read-only permissions', () => {
      expect(hasPermission(UserRole.VIEWER, Permission.OPERATION_READ)).toBe(true);
      expect(hasPermission(UserRole.VIEWER, Permission.DEVICE_READ)).toBe(true);
      expect(hasPermission(UserRole.VIEWER, Permission.VEHICLE_READ)).toBe(true);
      expect(hasPermission(UserRole.VIEWER, Permission.TELEMETRY_READ)).toBe(true);
      expect(hasPermission(UserRole.VIEWER, Permission.ALERT_EVENT_READ)).toBe(true);
      expect(hasPermission(UserRole.VIEWER, Permission.GEOFENCE_READ)).toBe(true);
    });

    it('VIEWER should NOT have write permissions', () => {
      expect(hasPermission(UserRole.VIEWER, Permission.OPERATION_CREATE)).toBe(false);
      expect(hasPermission(UserRole.VIEWER, Permission.OPERATION_UPDATE)).toBe(false);
      expect(hasPermission(UserRole.VIEWER, Permission.OPERATION_DELETE)).toBe(false);
      expect(hasPermission(UserRole.VIEWER, Permission.USER_CREATE)).toBe(false);
      expect(hasPermission(UserRole.VIEWER, Permission.ALERT_EVENT_ACKNOWLEDGE)).toBe(false);
    });

    it('OPERATOR should have alert management permissions', () => {
      expect(hasPermission(UserRole.OPERATOR, Permission.ALERT_EVENT_ACKNOWLEDGE)).toBe(true);
      expect(hasPermission(UserRole.OPERATOR, Permission.ALERT_EVENT_RESOLVE)).toBe(true);
    });

    it('OPERATOR should NOT have management permissions', () => {
      expect(hasPermission(UserRole.OPERATOR, Permission.USER_CREATE)).toBe(false);
      expect(hasPermission(UserRole.OPERATOR, Permission.DEVICE_CREATE)).toBe(false);
      expect(hasPermission(UserRole.OPERATOR, Permission.VEHICLE_CREATE)).toBe(false);
    });

    it('ADMIN should have full management permissions within tenant', () => {
      expect(hasPermission(UserRole.ADMIN, Permission.USER_CREATE)).toBe(true);
      expect(hasPermission(UserRole.ADMIN, Permission.USER_UPDATE)).toBe(true);
      expect(hasPermission(UserRole.ADMIN, Permission.OPERATION_CREATE)).toBe(true);
      expect(hasPermission(UserRole.ADMIN, Permission.OPERATION_UPDATE)).toBe(true);
      expect(hasPermission(UserRole.ADMIN, Permission.DEVICE_CREATE)).toBe(true);
      expect(hasPermission(UserRole.ADMIN, Permission.DEVICE_UPDATE)).toBe(true);
      expect(hasPermission(UserRole.ADMIN, Permission.VEHICLE_CREATE)).toBe(true);
      expect(hasPermission(UserRole.ADMIN, Permission.VEHICLE_UPDATE)).toBe(true);
    });

    it('ADMIN should NOT have tenant-level permissions', () => {
      expect(hasPermission(UserRole.ADMIN, Permission.TENANT_UPDATE)).toBe(false);
      expect(hasPermission(UserRole.ADMIN, Permission.USER_DELETE)).toBe(false);
    });

    it('OWNER should have tenant management permissions', () => {
      expect(hasPermission(UserRole.OWNER, Permission.TENANT_READ)).toBe(true);
      expect(hasPermission(UserRole.OWNER, Permission.TENANT_UPDATE)).toBe(true);
      expect(hasPermission(UserRole.OWNER, Permission.USER_DELETE)).toBe(true);
    });

    it('OWNER should NOT have cross-tenant permissions', () => {
      expect(hasPermission(UserRole.OWNER, Permission.TENANT_CREATE)).toBe(false);
      expect(hasPermission(UserRole.OWNER, Permission.TENANT_DELETE)).toBe(false);
    });

    it('SUPER_ADMIN should have all permissions including cross-tenant', () => {
      expect(hasPermission(UserRole.SUPER_ADMIN, Permission.TENANT_CREATE)).toBe(true);
      expect(hasPermission(UserRole.SUPER_ADMIN, Permission.TENANT_DELETE)).toBe(true);
      expect(hasPermission(UserRole.SUPER_ADMIN, Permission.USER_DELETE)).toBe(true);
      expect(hasPermission(UserRole.SUPER_ADMIN, Permission.OPERATION_DELETE)).toBe(true);
    });
  });

  describe('Critical Permission Scenarios', () => {
    it('should prevent VIEWER from creating operations', () => {
      expect(hasPermission(UserRole.VIEWER, Permission.OPERATION_CREATE)).toBe(false);
    });

    it('should prevent VIEWER from creating users', () => {
      expect(hasPermission(UserRole.VIEWER, Permission.USER_CREATE)).toBe(false);
    });

    it('should prevent ADMIN from deleting users (OWNER only)', () => {
      expect(hasPermission(UserRole.ADMIN, Permission.USER_DELETE)).toBe(false);
    });

    it('should allow OWNER to delete users', () => {
      expect(hasPermission(UserRole.OWNER, Permission.USER_DELETE)).toBe(true);
    });

    it('should prevent all non-super-admin from creating tenants', () => {
      expect(hasPermission(UserRole.VIEWER, Permission.TENANT_CREATE)).toBe(false);
      expect(hasPermission(UserRole.OPERATOR, Permission.TENANT_CREATE)).toBe(false);
      expect(hasPermission(UserRole.ADMIN, Permission.TENANT_CREATE)).toBe(false);
      expect(hasPermission(UserRole.OWNER, Permission.TENANT_CREATE)).toBe(false);
    });

    it('should allow SUPER_ADMIN to create tenants', () => {
      expect(hasPermission(UserRole.SUPER_ADMIN, Permission.TENANT_CREATE)).toBe(true);
    });

    it('should prevent OPERATOR from activating devices (ADMIN+ only)', () => {
      expect(hasPermission(UserRole.OPERATOR, Permission.DEVICE_ACTIVATE)).toBe(false);
    });

    it('should allow ADMIN to activate devices', () => {
      expect(hasPermission(UserRole.ADMIN, Permission.DEVICE_ACTIVATE)).toBe(true);
    });

    it('should prevent VIEWER from acknowledging alerts (OPERATOR+ only)', () => {
      expect(hasPermission(UserRole.VIEWER, Permission.ALERT_EVENT_ACKNOWLEDGE)).toBe(false);
    });

    it('should allow OPERATOR to acknowledge alerts', () => {
      expect(hasPermission(UserRole.OPERATOR, Permission.ALERT_EVENT_ACKNOWLEDGE)).toBe(true);
    });
  });
});
