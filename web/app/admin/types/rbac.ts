/**
 * Admin RBAC Types
 * Tipos para controle de permissões no frontend
 */

export enum UserRole {
  SUPER_ADMIN = 'super_admin',
  OWNER = 'owner',
  ADMIN = 'admin',
  OPERATOR = 'operator',
  VIEWER = 'viewer',
}

export enum UserStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  INVITED = 'invited',
}

export enum Permission {
  // Tenant management
  TENANT_CREATE = 'tenant:create',
  TENANT_READ = 'tenant:read',
  TENANT_UPDATE = 'tenant:update',
  TENANT_DELETE = 'tenant:delete',

  // User management
  USER_CREATE = 'user:create',
  USER_READ = 'user:read',
  USER_UPDATE = 'user:update',
  USER_DELETE = 'user:delete',

  // Operation management
  OPERATION_CREATE = 'operation:create',
  OPERATION_READ = 'operation:read',
  OPERATION_UPDATE = 'operation:update',
  OPERATION_DELETE = 'operation:delete',

  // Device management
  DEVICE_CREATE = 'device:create',
  DEVICE_READ = 'device:read',
  DEVICE_UPDATE = 'device:update',
  DEVICE_DELETE = 'device:delete',
  DEVICE_ACTIVATE = 'device:activate',
  DEVICE_SUSPEND = 'device:suspend',

  // Vehicle management
  VEHICLE_CREATE = 'vehicle:create',
  VEHICLE_READ = 'vehicle:read',
  VEHICLE_UPDATE = 'vehicle:update',
  VEHICLE_DELETE = 'vehicle:delete',

  // Alert management
  ALERT_RULE_CREATE = 'alert_rule:create',
  ALERT_RULE_READ = 'alert_rule:read',
  ALERT_RULE_UPDATE = 'alert_rule:update',
  ALERT_EVENT_READ = 'alert_event:read',
  ALERT_EVENT_ACKNOWLEDGE = 'alert_event:acknowledge',
  ALERT_EVENT_RESOLVE = 'alert_event:resolve',

  // Geofence management
  GEOFENCE_CREATE = 'geofence:create',
  GEOFENCE_READ = 'geofence:read',
  GEOFENCE_UPDATE = 'geofence:update',
  GEOFENCE_DELETE = 'geofence:delete',

  // Telemetry
  TELEMETRY_READ = 'telemetry:read',
}

// Permission matrix
const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  [UserRole.SUPER_ADMIN]: Object.values(Permission),

  [UserRole.OWNER]: [
    Permission.TENANT_READ,
    Permission.TENANT_UPDATE,
    Permission.USER_CREATE,
    Permission.USER_READ,
    Permission.USER_UPDATE,
    Permission.USER_DELETE,
    Permission.OPERATION_CREATE,
    Permission.OPERATION_READ,
    Permission.OPERATION_UPDATE,
    Permission.OPERATION_DELETE,
    Permission.DEVICE_CREATE,
    Permission.DEVICE_READ,
    Permission.DEVICE_UPDATE,
    Permission.DEVICE_DELETE,
    Permission.DEVICE_ACTIVATE,
    Permission.DEVICE_SUSPEND,
    Permission.VEHICLE_CREATE,
    Permission.VEHICLE_READ,
    Permission.VEHICLE_UPDATE,
    Permission.VEHICLE_DELETE,
    Permission.ALERT_RULE_CREATE,
    Permission.ALERT_RULE_READ,
    Permission.ALERT_RULE_UPDATE,
    Permission.ALERT_EVENT_READ,
    Permission.ALERT_EVENT_ACKNOWLEDGE,
    Permission.ALERT_EVENT_RESOLVE,
    Permission.GEOFENCE_CREATE,
    Permission.GEOFENCE_READ,
    Permission.GEOFENCE_UPDATE,
    Permission.GEOFENCE_DELETE,
    Permission.TELEMETRY_READ,
  ],

  [UserRole.ADMIN]: [
    Permission.USER_CREATE,
    Permission.USER_READ,
    Permission.USER_UPDATE,
    Permission.OPERATION_CREATE,
    Permission.OPERATION_READ,
    Permission.OPERATION_UPDATE,
    Permission.DEVICE_CREATE,
    Permission.DEVICE_READ,
    Permission.DEVICE_UPDATE,
    Permission.DEVICE_DELETE,
    Permission.DEVICE_ACTIVATE,
    Permission.DEVICE_SUSPEND,
    Permission.VEHICLE_CREATE,
    Permission.VEHICLE_READ,
    Permission.VEHICLE_UPDATE,
    Permission.VEHICLE_DELETE,
    Permission.ALERT_RULE_CREATE,
    Permission.ALERT_RULE_READ,
    Permission.ALERT_RULE_UPDATE,
    Permission.ALERT_EVENT_READ,
    Permission.ALERT_EVENT_ACKNOWLEDGE,
    Permission.ALERT_EVENT_RESOLVE,
    Permission.GEOFENCE_CREATE,
    Permission.GEOFENCE_READ,
    Permission.GEOFENCE_UPDATE,
    Permission.GEOFENCE_DELETE,
    Permission.TELEMETRY_READ,
  ],

  [UserRole.OPERATOR]: [
    Permission.OPERATION_READ,
    Permission.DEVICE_READ,
    Permission.VEHICLE_READ,
    Permission.ALERT_RULE_READ,
    Permission.ALERT_EVENT_READ,
    Permission.ALERT_EVENT_ACKNOWLEDGE,
    Permission.ALERT_EVENT_RESOLVE,
    Permission.GEOFENCE_READ,
    Permission.TELEMETRY_READ,
  ],

  [UserRole.VIEWER]: [
    Permission.OPERATION_READ,
    Permission.DEVICE_READ,
    Permission.VEHICLE_READ,
    Permission.ALERT_RULE_READ,
    Permission.ALERT_EVENT_READ,
    Permission.GEOFENCE_READ,
    Permission.TELEMETRY_READ,
  ],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function getPermissions(role: UserRole): Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export interface JwtPayload {
  sub: number;
  email: string;
  role: UserRole;
  tenantId: number | null;
  type: 'access' | 'refresh';
}

export interface AuthContextType {
  user: JwtPayload | null;
  isLoading: boolean;
  isImpersonating: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refreshToken: () => Promise<boolean>;
  hasPermission: (permission: Permission) => boolean;
  impersonate: (accessToken: string, refreshToken: string, userData: { id: string | number; name: string; email: string; role: string; tenantId: number | null }) => void;
  stopImpersonating: () => void;
}
