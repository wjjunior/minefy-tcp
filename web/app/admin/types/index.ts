/**
 * Admin Types
 * Tipos para o painel administrativo
 */

import { UserRole, UserStatus } from './rbac';

// ==================== TENANT TYPES ====================

export interface Tenant {
  id: number;
  name: string;
  cnpj: string;
  email: string;
  phone?: string;
  logo?: string;
  status: 'active' | 'suspended' | 'cancelled';
  settings?: string;
  createdAt: string;
  updatedAt: string;
  users?: UserSummary[];
  operations?: OperationSummary[];
  contracts?: ContractSummary[];
  devices?: DeviceSummary[];
}

export interface TenantSummary {
  id: number;
  name: string;
  status: string;
}

export interface CreateTenantInput {
  name: string;
  cnpj: string;
  email: string;
  phone?: string;
  logo?: string;
  settings?: string;
}

export interface UpdateTenantInput {
  name?: string;
  email?: string;
  phone?: string;
  logo?: string;
  status?: 'active' | 'suspended' | 'cancelled';
  settings?: string;
}

export interface TenantFilter {
  status?: string;
  search?: string;
}

// ==================== USER TYPES ====================

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  phone?: string;
  avatar?: string;
  tenantId?: number;
  tenant?: TenantSummary;
  operations?: OperationSummary[];
  lastLogin?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserSummary {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
}

export interface InviteUserInput {
  name: string;
  email: string;
  role: UserRole;
  phone?: string;
  tenantId?: number;
  operationIds?: number[];
}

export interface UpdateUserInput {
  name?: string;
  role?: UserRole;
  phone?: string;
  avatar?: string;
  status?: UserStatus;
}

export interface UserFilter {
  role?: UserRole;
  status?: UserStatus;
  search?: string;
  tenantId?: number;
}

export interface AssignOperationsInput {
  userId: number;
  operationIds: number[];
}

export interface ResetPasswordInput {
  userId: number;
  newPassword: string;
}

// ==================== OPERATION TYPES ====================

export interface Operation {
  id: number;
  name: string;
  type: string;
  status: string;
  address?: string;
  timezone: string;
  tenantId?: number;
  tenant?: TenantSummary;
  contractId?: number;
  centerPoint?: GeoJSONPoint;
  area?: GeoJSONPolygon;
  settings?: Record<string, unknown>;
  vehicles?: VehicleSummary[];
  geofences?: GeofenceSummary[];
  alertRules?: AlertRuleSummary[];
  createdAt: string;
  updatedAt: string;
}

export interface OperationSummary {
  id: number;
  name: string;
  type: string;
  status: string;
}

export interface CreateOperationInput {
  name: string;
  type: string;
  address?: string;
  timezone: string;
  contractId?: number;
  status?: string;
  centerPoint?: GeoJSONPoint;
  area?: GeoJSONPolygon;
  settings?: Record<string, unknown>;
}

export interface UpdateOperationInput {
  name?: string;
  type?: string;
  address?: string;
  timezone?: string;
  contractId?: number;
  status?: string;
  centerPoint?: GeoJSONPoint | null;
  area?: GeoJSONPolygon | null;
  settings?: Record<string, unknown> | null;
}

export interface AssignTenantToOperationInput {
  operationId: number;
  tenantId: number;
}

// ==================== VEHICLE TYPES ====================

export interface Vehicle {
  id: number;
  plate: string;
  model?: string;
  year?: number;
  type?: string;
  color?: string;
  chassis?: string;
  status: string;
  operationId?: number;
  operation?: OperationSummary;
  currentDeviceId?: number;
  currentDevice?: DeviceSummary;
  createdAt: string;
  updatedAt: string;
}

export interface VehicleSummary {
  id: number;
  plate: string;
  model?: string;
  status: string;
}

export interface CreateVehicleInput {
  operationId: number;
  plate: string;
  model?: string;
  year?: number;
  type?: string;
  color?: string;
  chassis?: string;
  currentDeviceId?: number;
  status?: string;
}

export interface UpdateVehicleInput {
  plate?: string;
  model?: string;
  year?: number;
  type?: string;
  color?: string;
  chassis?: string;
  currentDeviceId?: number;
  status?: string;
}

export interface TransferVehicleInput {
  vehicleId: number;
  targetOperationId: number;
}

export interface VehicleFilter {
  plate?: string;
  model?: string;
  type?: string;
  status?: string;
  operationId?: number;
  search?: string;
}

// ==================== DEVICE TYPES ====================

export interface DeviceLatestTelemetry {
  id: string;
  recordedAt: string;
}

export interface Device {
  id: number;
  imei: string;
  hwVersion?: number;
  fwVersion?: number;
  isActive: boolean;
  registrationStatus: string;
  tenantId?: number;
  tenant?: TenantSummary;
  vehicle?: VehicleSummary;
  latestTelemetry?: DeviceLatestTelemetry;
  firstSeen?: string;
  lastSeen?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeviceSummary {
  id: number;
  imei: string;
  isActive: boolean;
  registrationStatus: string;
}

export interface CreateDeviceInput {
  imei: string;
  hwVersion?: number;
  fwVersion?: number;
  tenantId?: number;
}

export interface UpdateDeviceInput {
  hwVersion?: number;
  fwVersion?: number;
  isActive?: boolean;
  registrationStatus?: string;
  tenantId?: number;
}

export interface ActivateDeviceInput {
  deviceId: number;
  tenantId: number;
}

export interface DeactivateDeviceInput {
  deviceId: number;
}

export interface DeviceFilter {
  imei?: string;
  isActive?: boolean;
  registrationStatus?: string;
  tenantId?: number;
  search?: string;
}

// ==================== CONTRACT TYPES ====================

export interface Contract {
  id: number;
  status: string;
  startDate: string;
  endDate?: string;
  maxDevices: number;
  maxUsers: number;
  maxOperations: number;
  settings?: Record<string, unknown>;
}

export interface ContractSummary {
  id: number;
  status: string;
  maxDevices: number;
  startDate?: string;
}

// ==================== GEOFENCE TYPES ====================

export interface GeofenceSummary {
  id: number;
  name: string;
  type: string;
}

// ==================== ALERT RULE TYPES ====================

export interface AlertRuleSummary {
  id: number;
  name: string;
  isActive: boolean;
}

// ==================== GEOJSON TYPES ====================

export interface GeoJSONPoint {
  type: 'Point';
  coordinates: [number, number];
}

export interface GeoJSONPolygon {
  type: 'Polygon';
  coordinates: number[][][];
}

// ==================== PAGINATION TYPES ====================

export interface PaginationInput {
  first?: number;
  after?: string;
  last?: number;
  before?: string;
}

export interface PageInfo {
  hasNextPage: boolean;
  hasPreviousPage: boolean;
  startCursor?: string;
  endCursor?: string;
}

export interface Edge<T> {
  node: T;
  cursor: string;
}

export interface Connection<T> {
  edges: Edge<T>[];
  pageInfo: PageInfo;
  totalCount?: number;
}

// ==================== OPERATION GEOFENCE TYPES ====================

export interface OperationGeofence {
  id: number;
  operationId: number;
  deviceGeofenceId: number;
  name: string | null;
  type: string | null;
  status: 'pending' | 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}
