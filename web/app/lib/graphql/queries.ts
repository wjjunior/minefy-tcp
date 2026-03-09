import { gql } from '@apollo/client';

export const GET_MY_OPERATIONS = gql`
  query GetMyOperations {
    operations {
      id
      name
    }
  }
`;

export const GET_GEOFENCES = gql`
  query GetGeofences($operationId: ID!) {
    geofences(operationId: $operationId) {
      id
      operationId
      name
      type
      geometry {
        type
        coordinates
      }
      color
      triggerOn
      activeHours {
        days
        startTime
        endTime
      }
      vehicleIds
      status
      createdAt
      updatedAt
    }
  }
`;

export const GET_GEOFENCE = gql`
  query GetGeofence($id: ID!) {
    geofence(id: $id) {
      id
      operationId
      name
      type
      geometry {
        type
        coordinates
      }
      color
      triggerOn
      activeHours {
        days
        startTime
        endTime
      }
      vehicleIds
      status
      createdAt
      updatedAt
    }
  }
`;

// Note: Geofence subscriptions (geofenceCreated, geofenceUpdated) are not yet
// available in the backend schema. Real-time updates use polling as fallback.

/**
 * Query: Get vehicles on map with their latest positions
 * Used by the dashboard map to show real vehicle markers
 */
export const GET_VEHICLES_ON_MAP = gql`
  query GetVehiclesOnMap($filter: MapFilterInput) {
    vehiclesOnMap(filter: $filter) {
      id
      plate
      model
      type
      status
      operationId
      operationName
      currentDeviceId
      position {
        latitude
        longitude
        speed
        direction
        recordedAt
      }
    }
  }
`;
