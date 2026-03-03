/**
 * Vehicle types for map display
 */

export interface VehiclePosition {
  lat: number;
  lng: number;
  heading?: number;
  speed?: number;
  timestamp: string;
}

export interface VehicleTelemetry {
  speed: number;
  heading: number;
  altitude?: number;
  odometer?: number;
  fuelLevel?: number;
  batteryVoltage?: number;
  engineTemp?: number;
  rpm?: number;
}

export interface VehicleDriver {
  id: string;
  name: string;
  phone?: string;
  photoUrl?: string;
}

export type VehicleStatus = 'online' | 'offline' | 'idle' | 'moving' | 'alert' | 'unknown';

export interface Vehicle {
  id: string;
  plate: string;
  model?: string;
  brand?: string;
  year?: number;
  color?: string;
  photoUrl?: string;
  status: VehicleStatus;
  position?: VehiclePosition;
  telemetry?: VehicleTelemetry;
  driver?: VehicleDriver;
  operationId?: string;
  operationName?: string;
  lastUpdate?: string;
  geofenceStatus?: 'inside' | 'outside' | null;
  currentGeofenceId?: string | null;
  currentGeofenceName?: string | null;
}

export interface VehicleFilter {
  operationId?: string;
  status?: VehicleStatus[];
  plate?: string;
  driverName?: string;
}

/**
 * Position history point for vehicle trajectory
 */
export interface PositionHistoryPoint {
  latitude: number;
  longitude: number;
  speed?: number | null;
  heading?: number | null;
  recordedAt: string | Date;
}
