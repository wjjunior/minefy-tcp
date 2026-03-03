import { gql } from '@apollo/client';

/**
 * Query: Get telemetry history for a device
 * Used for historical charts and analysis
 */
export const GET_TELEMETRY_HISTORY = gql`
  query GetTelemetryHistory($deviceId: ID!, $from: DateTime!, $to: DateTime!) {
    telemetryHistory(deviceId: $deviceId, from: $from, to: $to) {
      id
      deviceId
      recordedAt
      latitude
      longitude
      speed
      direction
      elevation
      fuelLevel
      coolantTemp
      engineRpm
      fuelUsed
      mileage
      gpsValid
      satellites
    }
  }
`;

/**
 * Query: Get last telemetry for a device
 * Used for real-time monitoring
 */
export const GET_LAST_TELEMETRY = gql`
  query GetLastTelemetry($deviceId: ID!) {
    lastTelemetry(deviceId: $deviceId) {
      id
      deviceId
      recordedAt
      receivedAt
      latitude
      longitude
      speed
      direction
      elevation
      fuelLevel
      coolantTemp
      engineRpm
      fuelUsed
      mileage
      gpsValid
      satellites
      device {
        id
        imei
      }
    }
  }
`;

/**
 * Query: Get route replay for a vehicle
 * Used for route visualization
 */
export const GET_ROUTE_REPLAY = gql`
  query GetRouteReplay($vehicleId: ID!, $from: DateTime!, $to: DateTime!) {
    routeReplay(vehicleId: $vehicleId, from: $from, to: $to) {
      position {
        type
        coordinates
      }
      speed
      direction
      recordedAt
    }
  }
`;

/**
 * Subscription: Real-time telemetry updates
 * Pushes updates when new telemetry arrives
 */
export const TELEMETRY_UPDATE_SUBSCRIPTION = gql`
  subscription OnTelemetryUpdate($operationId: ID!) {
    telemetryUpdate(operationId: $operationId) {
      id
      deviceId
      recordedAt
      receivedAt
      latitude
      longitude
      speed
      direction
      elevation
      fuelLevel
      coolantTemp
      engineRpm
      fuelUsed
      mileage
      gpsValid
      satellites
    }
  }
`;

/**
 * Query: Get all vehicles with their last telemetry
 * Used for fleet overview
 */
export const GET_VEHICLES_WITH_TELEMETRY = gql`
  query GetVehiclesWithTelemetry {
    vehicles {
      id
      plate
      model
      brand
      status
      deviceId
      lastTelemetry {
        speed
        latitude
        longitude
        coolantTemp
        fuelLevel
        engineRpm
        recordedAt
      }
    }
  }
`;
