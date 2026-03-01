/**
 * Alert types for the alerts page
 * MNY-101: Tela de Alertas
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

export enum AlertRuleType {
  GEOFENCE_ENTRY = 'GEOFENCE_ENTRY',
  GEOFENCE_EXIT = 'GEOFENCE_EXIT',
  SPEED_LIMIT = 'SPEED_LIMIT',
  IDLE_TIME = 'IDLE_TIME',
  IGNITION_ON = 'IGNITION_ON',
  IGNITION_OFF = 'IGNITION_OFF',
  SOS = 'SOS',
  CUSTOM = 'CUSTOM',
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
  alertRuleId: number;
  alertRuleName?: string;
  alertRuleType?: AlertRuleType;
  severity?: AlertSeverity;
  vehicleId: number;
  vehicleName?: string;
  vehiclePlate?: string;
  deviceId: number;
  position: AlertPosition;
  triggeredAt: string;
  triggerValue: string;
  status: AlertEventStatus;
  resolvedBy?: number | null;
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

export interface AlertEventFilter {
  operationId?: number;
  vehicleId?: number;
  alertRuleId?: number;
  status?: AlertEventStatus;
  severity?: AlertSeverity;
  fromDate?: string;
  toDate?: string;
}

export interface AlertEventPaginationInput {
  page?: number;
  limit?: number;
}
