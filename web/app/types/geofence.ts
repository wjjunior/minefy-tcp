export enum GeofenceType {
  POLYGON = 'polygon',
  CIRCLE = 'circle',
}

export enum GeofenceTriggerOn {
  ENTER = 'enter',
  EXIT = 'exit',
  BOTH = 'both',
}

export enum GeofenceStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

export interface GeoJSONGeometry {
  type: string;
  coordinates?: number[][][] | number[][] | number[];
}

export interface ActiveHours {
  days?: string[];
  startTime?: string;
  endTime?: string;
}

export interface Geofence {
  id: number;
  operationId: number;
  name: string;
  type: GeofenceType;
  geometry: GeoJSONGeometry;
  color: string;
  triggerOn: GeofenceTriggerOn;
  activeHours?: ActiveHours | null;
  vehicleIds?: number[] | null;
  status: GeofenceStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface CircleGeometry {
  center: [number, number];
  radius: number;
}
