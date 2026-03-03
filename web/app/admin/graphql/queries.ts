/**
 * Admin GraphQL Queries
 */

import { gql } from '@apollo/client';

// ==================== TENANT QUERIES ====================

export const GET_TENANTS = gql`
  query GetTenants($filter: TenantFilter) {
    tenants(filter: $filter) {
      id
      name
      slug
      document
      status
      settings
      createdAt
      updatedAt
      users {
        id
        name
        email
        role
        status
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
      slug
      document
      status
      settings
      createdAt
      updatedAt
      users {
        id
        name
        email
        role
        status
      }
      operations {
        id
        name
        type
        status
        address
        timezone
      }
      contracts {
        id
        status
        startDate
        endDate
        maxDevices
        maxUsers
        maxOperations
      }
      devices {
        id
        imei
        serialNumber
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
      tenant {
        id
        name
      }
      contractId
      centerPoint
      area
      settings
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
      tenant {
        id
        name
      }
      contractId
      centerPoint
      area
      settings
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
        name
        isActive
      }
      createdAt
      updatedAt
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
        serialNumber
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
      serialNumber
      model
      manufacturer
      firmwareVersion
      isActive
      registrationStatus
      tenantId
      tenant {
        id
        name
      }
      vehicleId
      vehicle {
        id
        plate
      }
      lastConnection
      metadata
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
      serialNumber
      model
      manufacturer
      firmwareVersion
      isActive
      registrationStatus
      tenantId
      tenant {
        id
        name
      }
      vehicleId
      vehicle {
        id
        plate
        model
      }
      latestTelemetry {
        id
        timestamp
        latitude
        longitude
        speed
        ignition
      }
      lastConnection
      metadata
      createdAt
      updatedAt
    }
  }
`;
