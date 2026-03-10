/**
 * Alert types for the alerts page
 * MNY-101: Tela de Alertas
 *
 * Aligned with backend GraphQL schema enums.
 */

export enum AlertEventStatus {
  NEW = 'NEW',
  SEEN = 'SEEN',
  ACKNOWLEDGED = 'ACKNOWLEDGED',
  RESOLVED = 'RESOLVED',
}

export enum AlertSeverity {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
  CRITICAL = 'CRITICAL',
}

/**
 * AlertRuleType must match the backend GraphQL enum AlertRuleType.
 * Backend values: SPEED, OFFLINE, GEOFENCE, BATTERY, FUEL_DROP, COOLANT, RPM
 */
export enum AlertRuleType {
  SPEED = 'SPEED',
  OFFLINE = 'OFFLINE',
  GEOFENCE = 'GEOFENCE',
  BATTERY = 'BATTERY',
  FUEL_DROP = 'FUEL_DROP',
  COOLANT = 'COOLANT',
  RPM = 'RPM',
}

export interface AlertPosition {
  latitude: number;
  longitude: number;
  altitude?: number | null;
  speed?: number | null;
  heading?: number | null;
}

export interface AlertEvent {
  id: string;
  alertRuleId: string;
  alertRuleName?: string;
  alertRuleType?: AlertRuleType;
  severity?: AlertSeverity;
  vehicleId: string;
  vehicleName?: string;
  vehiclePlate?: string;
  deviceId: string;
  position: AlertPosition;
  triggeredAt: string;
  triggerValue: string;
  status: AlertEventStatus;
  resolvedBy?: string | null;
  resolvedByName?: string | null;
  resolvedAt?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AlertEventPagination {
  items: AlertEvent[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

/**
 * AlertEventFilter aligned with backend AlertEventFilter input type.
 * Note: backend does NOT have a severity field - severity is derived from the rule type.
 */
export interface AlertEventFilter {
  operationId?: string;
  vehicleId?: string;
  alertRuleId?: string;
  status?: AlertEventStatus;
  fromDate?: string;
  toDate?: string;
}

export interface AlertEventPaginationInput {
  page?: number;
  limit?: number;
}
