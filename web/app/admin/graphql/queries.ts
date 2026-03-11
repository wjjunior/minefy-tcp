/**
 * Admin GraphQL Queries
 *
 * These queries use the admin-specific schema types (adminTenants, adminUsers, etc.)
 * which require SUPER_ADMIN role and provide cross-tenant access.
 * For non-admin queries (tenants, operations, etc.) we use the regular schema
 * where the admin types don't yet have full support (e.g. nested relations).
 */

import { gql } from '@apollo/client';

// ==================== DASHBOARD STATS ====================

export const GET_ADMIN_DASHBOARD_STATS = gql`
  query GetAdminDashboardStats {
    adminDashboardStats {
      totalTenants
      totalUsers
      totalOperations
      totalVehicles
      totalDevices
    }
  }
`;

// ==================== TENANT QUERIES ====================

export const GET_TENANTS = gql`
  query GetTenants($filter: TenantFilter) {
    tenants(filter: $filter) {
      id
      name
      cnpj
      email
      phone
      status
      settings
      createdAt
      updatedAt
      users {
        id
        name
        email
      }
      operations {
        id
        name
        type
        status
      }
      contracts {
        id
        status
        maxDevices
      }
      devices {
        id
        imei
        isActive
      }
    }
  }
`;

export const GET_TENANT = gql`
  query GetTenant($id: ID!) {
    tenant(id: $id) {
      id
      name
      cnpj
      email
      phone
      logo
      status
      settings
      createdAt
      updatedAt
      users {
        id
        name
        email
      }
      operations {
        id
        name
        type
        status
      }
      contracts {
        id
        status
        startDate
        endDate
        maxDevices
      }
      devices {
        id
        imei
        isActive
        registrationStatus
      }
    }
  }
`;

// ==================== USER QUERIES ====================

export const GET_USERS = gql`
  query GetUsers($filter: UserFilter) {
    users(filter: $filter) {
      id
      name
      email
      role
      status
      phone
      avatar
      tenantId
      tenant {
        id
        name
      }
      operations {
        id
        name
      }
      lastLogin
      createdAt
      updatedAt
    }
  }
`;

export const GET_USER = gql`
  query GetUser($id: ID!) {
    user(id: $id) {
      id
      name
      email
      role
      status
      phone
      avatar
      tenantId
      tenant {
        id
        name
      }
      operations {
        id
        name
        type
      }
      lastLogin
      createdAt
      updatedAt
    }
  }
`;

// ==================== OPERATION QUERIES ====================

export const GET_OPERATIONS = gql`
  query GetOperations {
    operations {
      id
      name
      type
      status
      address
      timezone
      tenantId
      contractId
      vehicles {
        id
        plate
        model
        status
      }
      centerPoint {
        type
        coordinates
      }
      area {
        type
        coordinates
      }
      settings {
        notificationEmail
        autoAlertEnabled
        geofenceCheckInterval
      }
      createdAt
      updatedAt
    }
  }
`;

export const GET_OPERATION = gql`
  query GetOperation($id: ID!) {
    operation(id: $id) {
      id
      name
      type
      status
      address
      timezone
      tenantId
      contractId
      centerPoint {
        type
        coordinates
      }
      area {
        type
        coordinates
      }
      settings {
        notificationEmail
        autoAlertEnabled
        geofenceCheckInterval
      }
      vehicles {
        id
        plate
        model
        status
      }
      geofences {
        id
        name
        type
      }
      alertRules {
        id
        type
        status
      }
      createdAt
      updatedAt
    }
  }
`;

// Admin operations query — includes tenant relation
export const GET_ADMIN_OPERATIONS = gql`
  query GetAdminOperations($filter: AdminOperationFilterInput, $pagination: AdminPaginationInput) {
    adminAllOperations(filter: $filter, pagination: $pagination) {
      edges {
        node {
          id
          name
          type
          status
          address
          timezone
          tenantId
          tenant {
            id
            name
          }
          createdAt
          updatedAt
        }
        cursor
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
        totalCount
      }
    }
  }
`;

// ==================== VEHICLE QUERIES ====================

export const GET_VEHICLES = gql`
  query GetVehicles($input: ListVehiclesInput) {
    vehicles(input: $input) {
      edges {
        node {
          id
          plate
          model
          year
          type
          color
          chassis
          status
          operationId
          operation {
            id
            name
          }
          currentDeviceId
          currentDevice {
            id
            imei
          }
          createdAt
          updatedAt
        }
        cursor
      }
      pageInfo {
        hasNextPage
        hasPreviousPage
        startCursor
        endCursor
        totalCount
      }
    }
  }
`;

export const GET_ADMIN_VEHICLES = gql`
  query GetAdminVehicles($filter: AdminVehicleFilterInput, $pagination: AdminPaginationInput) {
    adminAllVehicles(filter: $filter, pagination: $pagination) {
      edges {
        node {
          id
          plate
          model
          currentDeviceId
        }
      }
    }
  }
`;

export const GET_VEHICLE = gql`
  query GetVehicle($id: ID!) {
    vehicle(id: $id) {
      id
      plate
      model
      year
      type
      color
      chassis
      status
      operationId
      operation {
        id
        name
      }
      currentDeviceId
      currentDevice {
        id
        imei
      }
      createdAt
      updatedAt
    }
  }
`;

// ==================== DEVICE QUERIES ====================

export const GET_DEVICES = gql`
  query GetDevices($filter: DeviceFilter) {
    devices(filter: $filter) {
      id
      imei
      hwVersion
      fwVersion
      isActive
      registrationStatus
      tenantId
      tenant {
        id
        name
      }
      vehicle {
        id
        plate
      }
      latestTelemetry {
        id
        recordedAt
      }
      firstSeen
      lastSeen
      createdAt
      updatedAt
    }
  }
`;

export const GET_DEVICE = gql`
  query GetDevice($id: ID!) {
    device(id: $id) {
      id
      imei
      hwVersion
      fwVersion
      isActive
      registrationStatus
      tenantId
      tenant {
        id
        name
      }
      vehicle {
        id
        plate
        model
      }
      latestTelemetry {
        id
        recordedAt
        receivedAt
        latitude
        longitude
        satellites
        gpsValid
        speed
        direction
        elevation
        hdop
        fuelLevel
        coolantTemp
        engineRpm
        fuelUsed
        mileage
        ecoAccel
        ecoBrake
        ecoCornering
        geofenceId
        cycleStartAt
        queueTimeSecs
        loadingTimeSecs
        cycleEndAt
      }
      firstSeen
      lastSeen
      createdAt
      updatedAt
    }
  }
`;

// ==================== OPERATION GEOFENCE QUERIES ====================

export const GET_OPERATION_GEOFENCES = gql`
  query GetOperationGeofences($operationId: ID!) {
    operationGeofences(operationId: $operationId) {
      id
      operationId
      deviceGeofenceId
      name
      type
      status
      createdAt
      updatedAt
    }
  }
`;

export const GET_GEOFENCE_TYPES = gql`
  query GetGeofenceTypes($operationId: ID!) {
    geofenceTypes(operationId: $operationId)
  }
`;
