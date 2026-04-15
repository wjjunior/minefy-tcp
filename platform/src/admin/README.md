# Admin Module

This module provides full administrative functionality for managing the Minefy TCP platform.

## Implemented Tasks

### MNY-153: Tenants CRUD
- **Query:** `adminTenants(filter)`, `adminTenant(id)`
- **Mutation:** `adminCreateTenant`, `adminUpdateTenant`, `adminDeactivateTenant`
- Soft delete with status control (active, suspended, cancelled)

### MNY-154: Users CRUD (Admin)
- **Query:** `adminUsers(filter, pagination)` with pagination
- **Mutation:**
  - `adminCreateUser` - Create user
  - `adminUpdateUser` - Update user
  - `adminDeactivateUser` - Deactivate user (soft delete)
  - `adminResetPassword` - Reset password
  - `adminInviteUser` - Invite via email
- Full role management (super_admin, owner, admin, operator, viewer)

### MNY-155: Operations CRUD (Admin)
- **Query:** `adminAllOperations(filter, pagination)` - Across all tenants for super admin
- **Mutation:**
  - `adminCreateOperation` - Create operation
  - `adminUpdateOperation` - Update operation
  - `adminDeleteOperation` - Delete operation (soft delete)
  - `adminAssignTenantToOperation` - Assign a tenant to an operation

### MNY-156: Vehicles CRUD (Admin)
- **Query:** `adminAllVehicles(filter, pagination)` with advanced filters
- **Mutation:**
  - `adminCreateVehicle` - Create vehicle
  - `adminUpdateVehicle` - Update vehicle
  - `adminDeleteVehicle` - Delete vehicle
  - `adminBulkUpdateVehicleStatus` - Bulk operations (activate/deactivate multiple)
  - `adminTransferVehicle` - Transfer vehicle between operations

### MNY-157: Devices CRUD (Admin)
- **Query:** `adminAllDevices(filter, pagination)` with status
- **Mutation:**
  - `adminCreateDevice` - Create device
  - `adminUpdateDevice` - Update device
  - `adminActivateDevice` - Activate device
  - `adminDeactivateDevice` - Deactivate device
  - `adminAssignDeviceToVehicle` - Link a device to a vehicle

## Security

All administrative operations require the `SUPER_ADMIN` role. The module uses:
- `@Roles(UserRole.SUPER_ADMIN)` decorator for access control
- `TenantContext.isSuperAdmin()` for additional validation in the service
- Granular permissions via RBAC

## Pagination

All listing queries support pagination via `AdminPaginationInput`:
```graphql
input AdminPaginationInput {
  page: Int! = 1
  limit: Int! = 20
}
```

Responses use the Connection pattern:
```graphql
type AdminUserConnection {
  edges: [AdminUserEdge!]!
  pageInfo: PageInfo!
}
```

## Filters

Each entity has its own filters:
- **Users:** role, status, tenantId, search
- **Tenants:** status, search
- **Operations:** status, tenantId, search
- **Vehicles:** status, operationId, tenantId, search, plate, model, type
- **Devices:** registrationStatus, tenantId, search, imei, isActive

## Usage Examples

### List all tenants
```graphql
query {
  adminTenants(filter: { status: ACTIVE }) {
    id
    name
    cnpj
    email
    status
    users { id name email }
    operations { id name }
  }
}
```

### Create user
```graphql
mutation {
  adminCreateUser(input: {
    name: "John Doe"
    email: "john@example.com"
    password: "secure123"
    role: ADMIN
    tenantId: 1
  }) {
    id
    name
    email
    role
    status
  }
}
```

### Bulk update vehicles
```graphql
mutation {
  adminBulkUpdateVehicleStatus(input: {
    vehicleIds: [1, 2, 3]
    newStatus: INACTIVE
  }) {
    success
    processedCount
    successCount
    errors
  }
}
```
