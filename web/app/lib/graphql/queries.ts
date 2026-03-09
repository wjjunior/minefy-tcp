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

export const GEOFENCE_CREATED_SUBSCRIPTION = gql`
  subscription OnGeofenceCreated($operationId: ID!) {
    geofenceCreated(operationId: $operationId) {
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
      status
    }
  }
`;

export const GEOFENCE_UPDATED_SUBSCRIPTION = gql`
  subscription OnGeofenceUpdated($operationId: ID!) {
    geofenceUpdated(operationId: $operationId) {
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
      status
    }
  }
`;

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
