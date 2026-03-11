/**
 * Admin GraphQL Mutations
 *
 * Uses both regular and admin-specific mutations.
 * Admin mutations (adminXxx) require SUPER_ADMIN role.
 */

import { gql } from '@apollo/client';

// ==================== IMPERSONATE ====================

export const IMPERSONATE_USER = gql`
  mutation ImpersonateUser($id: ID!) {
    adminImpersonateUser(id: $id) {
      accessToken
      refreshToken
      user {
        id
        name
        email
        role
        tenantId
      }
      expiresIn
    }
  }
`;

// ==================== TENANT MUTATIONS ====================

export const CREATE_TENANT = gql`
  mutation CreateTenant($input: CreateTenantInput!) {
    createTenant(input: $input) {
      id
      name
      cnpj
      email
      status
      settings
      createdAt
      updatedAt
    }
  }
`;

export const UPDATE_TENANT = gql`
  mutation UpdateTenant($id: ID!, $input: UpdateTenantInput!) {
    updateTenant(id: $id, input: $input) {
      id
      name
      cnpj
      email
      status
      settings
      createdAt
      updatedAt
    }
  }
`;

export const DELETE_TENANT = gql`
  mutation DeleteTenant($id: ID!) {
    deleteTenant(id: $id)
  }
`;

export const SUSPEND_TENANT = gql`
  mutation SuspendTenant($id: ID!) {
    suspendTenant(id: $id) {
      id
      status
    }
  }
`;

export const CANCEL_TENANT = gql`
  mutation CancelTenant($id: ID!) {
    cancelTenant(id: $id) {
      id
      status
    }
  }
`;

export const ACTIVATE_TENANT = gql`
  mutation ActivateTenant($id: ID!) {
    activateTenant(id: $id) {
      id
      status
    }
  }
`;

// ==================== USER MUTATIONS ====================

export const INVITE_USER = gql`
  mutation AdminInviteUser($input: AdminCreateUserInput!) {
    adminInviteUser(input: $input) {
      id
      name
      email
      role
      status
      phone
      tenantId
      createdAt
    }
  }
`;

export const UPDATE_USER = gql`
  mutation UpdateUser($id: ID!, $input: UpdateUserInput!) {
    updateUser(id: $id, input: $input) {
      id
      name
      email
      role
      status
      phone
      avatar
      updatedAt
    }
  }
`;

export const ADMIN_UPDATE_USER = gql`
  mutation AdminUpdateUser($id: ID!, $input: AdminUpdateUserInput!) {
    adminUpdateUser(id: $id, input: $input) {
      id
      name
      email
      role
      status
      phone
      avatar
      tenantId
      updatedAt
    }
  }
`;

export const DEACTIVATE_USER = gql`
  mutation AdminDeactivateUser($id: ID!) {
    adminDeactivateUser(id: $id) {
      id
      status
    }
  }
`;

export const ACTIVATE_USER = gql`
  mutation AdminActivateUser($id: ID!) {
    adminActivateUser(id: $id) {
      id
      status
    }
  }
`;

export const ASSIGN_OPERATIONS_TO_USER = gql`
  mutation AssignOperationsToUser($input: AssignOperationsToUserInput!) {
    assignOperationsToUser(input: $input) {
      id
      name
      operations {
        id
        name
      }
    }
  }
`;

export const RESET_USER_PASSWORD = gql`
  mutation ResetUserPassword($id: ID!, $input: AdminResetPasswordInput!) {
    adminResetPassword(id: $id, input: $input) {
      id
      name
      email
    }
  }
`;

// ==================== OPERATION MUTATIONS ====================

export const CREATE_OPERATION = gql`
  mutation CreateOperation($input: CreateOperationInput!) {
    createOperation(input: $input) {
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
      createdAt
    }
  }
`;

export const UPDATE_OPERATION = gql`
  mutation UpdateOperation($id: ID!, $input: UpdateOperationInput!) {
    updateOperation(id: $id, input: $input) {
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
      updatedAt
    }
  }
`;

export const DELETE_OPERATION = gql`
  mutation DeleteOperation($id: ID!) {
    deleteOperation(id: $id)
  }
`;

export const ADMIN_CREATE_OPERATION = gql`
  mutation AdminCreateOperation($input: AdminCreateOperationInput!) {
    adminCreateOperation(input: $input) {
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
    }
  }
`;

export const ADMIN_UPDATE_OPERATION = gql`
  mutation AdminUpdateOperation($id: ID!, $input: AdminUpdateOperationInput!) {
    adminUpdateOperation(id: $id, input: $input) {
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
      updatedAt
    }
  }
`;

export const ADMIN_DELETE_OPERATION = gql`
  mutation AdminDeleteOperation($id: ID!) {
    adminDeleteOperation(id: $id)
  }
`;

export const ASSIGN_TENANT_TO_OPERATION = gql`
  mutation AssignTenantToOperation($input: AdminAssignTenantToOperationInput!) {
    adminAssignTenantToOperation(input: $input) {
      id
      tenantId
    }
  }
`;

// ==================== VEHICLE MUTATIONS ====================

export const CREATE_VEHICLE = gql`
  mutation CreateVehicle($input: CreateVehicleInput!) {
    createVehicle(input: $input) {
      id
      plate
      model
      year
      type
      color
      chassis
      status
      operationId
      currentDeviceId
      createdAt
    }
  }
`;

export const UPDATE_VEHICLE = gql`
  mutation UpdateVehicle($id: ID!, $input: UpdateVehicleInput!) {
    updateVehicle(id: $id, input: $input) {
      id
      plate
      model
      year
      type
      color
      chassis
      status
      operationId
      currentDeviceId
      updatedAt
    }
  }
`;

export const DELETE_VEHICLE = gql`
  mutation DeleteVehicle($id: ID!) {
    deleteVehicle(id: $id) {
      id
      status
    }
  }
`;

export const TRANSFER_VEHICLE = gql`
  mutation TransferVehicle($input: AdminTransferVehicleInput!) {
    adminTransferVehicle(input: $input) {
      id
      operationId
    }
  }
`;

export const ASSIGN_DEVICE_TO_VEHICLE = gql`
  mutation AssignDeviceToVehicle($input: AssignDeviceToVehicleInput!) {
    assignDeviceToVehicle(input: $input) {
      id
      plate
      currentDeviceId
      currentDevice {
        id
        imei
      }
    }
  }
`;

// ==================== DEVICE MUTATIONS ====================

export const CREATE_DEVICE = gql`
  mutation CreateDevice($input: CreateDeviceInput!) {
    createDevice(input: $input) {
      id
      imei
      hwVersion
      fwVersion
      isActive
      registrationStatus
      tenantId
      createdAt
    }
  }
`;

export const UPDATE_DEVICE = gql`
  mutation UpdateDevice($id: ID!, $input: UpdateDeviceInput!) {
    updateDevice(id: $id, input: $input) {
      id
      imei
      hwVersion
      fwVersion
      isActive
      registrationStatus
      tenantId
      updatedAt
    }
  }
`;

export const DELETE_DEVICE = gql`
  mutation DeleteDevice($id: ID!) {
    deleteDevice(id: $id)
  }
`;

export const ACTIVATE_DEVICE = gql`
  mutation ActivateDevice($input: AdminActivateDeviceInput!) {
    adminActivateDevice(input: $input) {
      id
      isActive
      registrationStatus
      tenantId
    }
  }
`;

export const DEACTIVATE_DEVICE = gql`
  mutation DeactivateDevice($id: ID!) {
    adminDeactivateDevice(id: $id) {
      id
      isActive
      registrationStatus
    }
  }
`;

export const ADMIN_ASSIGN_DEVICE_TO_VEHICLE = gql`
  mutation AdminAssignDeviceToVehicle($input: AdminAssignDeviceToVehicleInput!) {
    adminAssignDeviceToVehicle(input: $input) {
      id
      isActive
      registrationStatus
      tenantId
    }
  }
`;

// ==================== OPERATION GEOFENCE MUTATIONS ====================

export const UPDATE_OPERATION_GEOFENCE = gql`
  mutation UpdateOperationGeofence($id: ID!, $input: UpdateOperationGeofenceInput!) {
    updateOperationGeofence(id: $id, input: $input) {
      id
      name
      type
      status
      updatedAt
    }
  }
`;
