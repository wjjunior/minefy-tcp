/**
 * DTOs for Redis events published by the Ingestor service
 */

export interface TelemetryReceivedEvent {
  device_id: string;
  timestamp: string;
  lat: number;
  lon: number;
  speed: number;
  satellites: number;
  fuel?: number;
  rpm?: number;
  [key: string]: string | number | boolean | null | undefined; // Allow additional telemetry fields
}

export interface DeviceConnectedEvent {
  device_id: string;
  timestamp: string;
  ip_address: string;
}

export interface DeviceDisconnectedEvent {
  device_id: string;
  timestamp: string;
  duration: number;
  packets_count: number;
}

export interface DeviceRegisteredEvent {
  device_id: string;
  timestamp: string;
  status: 'pending';
}

export type RedisEvent =
  | TelemetryReceivedEvent
  | DeviceConnectedEvent
  | DeviceDisconnectedEvent
  | DeviceRegisteredEvent;
