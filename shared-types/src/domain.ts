/**
 * @fileoverview Domain Types
 * @description Shared domain types used across the application
 */

// User-related types
export interface User {
  id: string;
  email: string;
  name?: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export enum UserRole {
  ADMIN = 'admin',
  USER = 'user',
  VIEWER = 'viewer',
}

// Device-related types
export interface Device {
  id: string;
  name: string;
  status: DeviceStatus;
  lastSeen?: Date;
  metadata?: Record<string, unknown>;
}

export enum DeviceStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  MAINTENANCE = 'maintenance',
}

// Tenant-related types
export interface Tenant {
  id: string;
  name: string;
  slug: string;
  settings?: TenantSettings;
}

export interface TenantSettings {
  timezone: string;
  language: string;
  features: string[];
}

// API Response types
export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface PaginationInfo {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationInfo;
}
