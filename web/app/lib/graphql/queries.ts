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

/**
 * Query: Get dashboard stats with filters
 * Used by the monitoring dashboard for KPIs and charts
 */
export const GET_DASHBOARD_STATS = gql`
  query GetDashboardStats($filter: DashboardFilterInput) {
    dashboardStats(filter: $filter) {
      vehicles {
        totalVehicles
        activeVehicles
        maintenanceVehicles
        inactiveVehicles
        onlineVehicles
        offlineVehicles
      }
      devices {
        totalDevices
        pendingDevices
        activeDevices
        suspendedDevices
        onlineDevices
        offlineDevices
      }
      telemetry {
        totalRecords
        avgSpeed
        maxSpeed
        totalDistance
        avgFuelConsumption
        movingHours
        stoppedHours
      }
      alerts {
        totalAlerts
        lowCount
        mediumCount
        highCount
        criticalCount
        resolvedCount
        pendingCount
      }
      geofences {
        totalGeofences
        entriesCount
        exitsCount
        violationsCount
      }
      kmByDay {
        name
        data {
          timestamp
          value
          label
        }
      }
      alertsByDay {
        name
        data {
          timestamp
          value
          label
        }
      }
      lastUpdated
      period
    }
  }
`;

/**
 * Query: Get fleet overview for a specific operation
 * Used for quick KPI summary
 */
export const GET_FLEET_OVERVIEW = gql`
  query GetFleetOverview($operationId: ID!) {
    fleetOverview(operationId: $operationId) {
      totalVehicles
      vehiclesOnline
      vehiclesOffline
      vehiclesByStatus {
        active
        maintenance
        inactive
      }
      totalDevices
      devicesOnline
      devicesOffline
      devicesByStatus {
        pending
        active
        suspended
        decommissioned
      }
      activeAlerts
      alertsByStatus {
        new
        seen
        acknowledged
        resolved
      }
      activeGeofences
      totalKmToday
      averageSpeed
    }
  }
`;

/**
 * Query: Get alert events (for dashboard recent alerts)
 */
export const GET_RECENT_ALERT_EVENTS = gql`
  query GetRecentAlertEvents($filter: AlertEventFilter, $pagination: AlertEventPaginationInput) {
    alertEvents(filter: $filter, pagination: $pagination) {
      items {
        id
        alertRuleId
        vehicleId
        deviceId
        triggeredAt
        triggerValue
        status
        createdAt
      }
      total
      page
      limit
      hasMore
    }
  }
`;
