# MNY-17: Admin Panel Frontend

This module implements the full Admin Panel for the Minefy TCP platform.

## Structure

```
app/admin/
├── components/           # Reusable components
│   ├── AdminLayout.tsx   # Main layout with sidebar/header
│   ├── AdminSidebar.tsx  # Side navigation
│   ├── AdminHeader.tsx   # Header with breadcrumbs and user menu
│   └── PermissionGuard.tsx # Permission control component
├── context/             # React contexts
│   └── AuthContext.tsx  # Authentication context
├── hooks/               # Custom hooks
│   └── usePermissions.ts # Hook to check permissions
├── types/               # Type definitions
│   ├── rbac.ts          # RBAC types (roles, permissions)
│   └── index.ts         # Entity types
├── graphql/             # Queries and mutations
│   ├── queries.ts       # GraphQL queries
│   └── mutations.ts     # GraphQL mutations
├── tenants/             # CRUD Tenants
├── users/               # CRUD Users
├── operations/          # CRUD Operations
├── vehicles/            # CRUD Vehicles (with bulk actions)
├── devices/             # CRUD Devices
├── access-denied/       # Access denied page
├── login/               # Login page
├── layout.tsx           # Root layout with AuthProvider
├── page.tsx             # Dashboard
└── README.md            # This documentation
```

## Implemented Features

### MNY-152: Admin Layout
- Navigation sidebar (Tenants, Users, Operations, Vehicles, Devices)
- Header with logged-in user and logout
- Responsive layout (mobile-friendly)
- Dynamic breadcrumbs

### MNY-158: Permissions and RBAC in the UI
- PermissionGuard component (show/hide based on role)
- Roles: super_admin, owner, admin, operator, viewer
- Access denied page (/admin/access-denied)

### CRUD Pages

#### Tenants
- List with filters and search
- Creation form
- Details page with statistics
- Actions: Edit, Suspend, Cancel, Delete

#### Users
- List with filters (role, status)
- Invite page (/admin/users/invite)
- Password reset modal
- Actions: Edit, Deactivate

#### Operations
- List with filters
- Create/edit form
- Tenant assignment
- Actions: Edit, Delete, Assign Tenant

#### Vehicles
- List with filters
- Bulk actions (multi-select)
- Transfer between operations
- Actions: Edit, Delete, Transfer

#### Devices
- List with filters
- Activation/Deactivation
- Tenant association
- Actions: Edit, Activate, Deactivate, Delete

## RBAC - Permission Matrix

| Permission | super_admin | owner | admin | operator | viewer |
|-----------|-------------|-------|-------|----------|--------|
| TENANT_* | YES | YES READ/UPDATE | NO | NO | NO |
| USER_* | YES | YES | YES CREATE/READ/UPDATE | NO | NO |
| OPERATION_* | YES | YES | YES | READ | READ |
| VEHICLE_* | YES | YES | YES | READ | READ |
| DEVICE_* | YES | YES | YES | READ | READ |

## Using PermissionGuard

```tsx
// Check a permission
<PermissionGuard permission={Permission.USER_CREATE}>
  <CreateUserButton />
</PermissionGuard>

// Check any permission (OR)
<PermissionGuard permissions={[Permission.USER_CREATE, Permission.USER_UPDATE]}>
  <UserActions />
</PermissionGuard>

// Check a specific role
<PermissionGuard role="admin">
  <AdminOnlyFeature />
</PermissionGuard>

// With fallback
<PermissionGuard 
  permission={Permission.USER_DELETE}
  fallback={<DisabledButton />}
>
  <DeleteButton />
</PermissionGuard>

// Hide completely
<PermissionGuard permission={Permission.USER_DELETE} hideOnDeny>
  <DeleteButton />
</PermissionGuard>
```

## Using the usePermissions Hook

```tsx
const { can, canAny, canAll, isAdmin, getRole } = usePermissions();

// Check permission
if (can(Permission.USER_CREATE)) { ... }

// Check role
if (isAdmin()) { ... }

// Get current role
const role = getRole();
```

## Routes

| Route | Description | Permission |
|------|-----------|-----------|
| /admin | Dashboard | Authenticated |
| /admin/login | Login | Public |
| /admin/tenants | Tenants list | TENANT_READ |
| /admin/tenants/new | Create Tenant | TENANT_CREATE |
| /admin/tenants/[id] | Tenant details | TENANT_READ |
| /admin/users | Users list | USER_READ |
| /admin/users/invite | Invite User | USER_CREATE |
| /admin/operations | Operations list | OPERATION_READ |
| /admin/vehicles | Vehicles list | VEHICLE_READ |
| /admin/devices | Devices list | DEVICE_READ |
| /admin/access-denied | Access Denied | Public |

## Dependencies

- @apollo/client - GraphQL client
- lucide-react - Icons
- next - Framework
- react/react-dom - React

## Backend Integration

GraphQL queries and mutations are defined in:
- `graphql/queries.ts` - Queries
- `graphql/mutations.ts` - Mutations

The backend must expose the GraphQL schema as defined in:
- `platform/src/tenants/tenants.resolver.ts`
- `platform/src/users/users.resolver.ts`
- `platform/src/operations/operations.resolver.ts`
- `platform/src/vehicles/vehicles.resolver.ts`
- `platform/src/devices/devices.resolver.ts`
