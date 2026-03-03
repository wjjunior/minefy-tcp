# Módulo Administrativo (Admin Module)

Este módulo fornece funcionalidades administrativas completas para gestão da plataforma Minefy TCP.

## Tarefas Implementadas

### MNY-153: CRUD Tenants
- **Query:** `adminTenants(filter)`, `adminTenant(id)`
- **Mutation:** `adminCreateTenant`, `adminUpdateTenant`, `adminDeactivateTenant`
- Soft delete com controle de status (active, suspended, cancelled)

### MNY-154: CRUD Usuários (Admin)
- **Query:** `adminUsers(filter, pagination)` com paginação
- **Mutation:** 
  - `adminCreateUser` - Criar usuário
  - `adminUpdateUser` - Atualizar usuário
  - `adminDeactivateUser` - Desativar usuário (soft delete)
  - `adminResetPassword` - Resetar senha
  - `adminInviteUser` - Convite por email
- Gerenciamento completo de roles (super_admin, owner, admin, operator, viewer)

### MNY-155: CRUD Operações (Admin)
- **Query:** `adminAllOperations(filter, pagination)` - Across all tenants para super admin
- **Mutation:**
  - `adminCreateOperation` - Criar operação
  - `adminUpdateOperation` - Atualizar operação
  - `adminDeleteOperation` - Deletar operação (soft delete)
  - `adminAssignTenantToOperation` - Atribuir tenant a operação

### MNY-156: CRUD Veículos (Admin)
- **Query:** `adminAllVehicles(filter, pagination)` com filtros avançados
- **Mutation:**
  - `adminCreateVehicle` - Criar veículo
  - `adminUpdateVehicle` - Atualizar veículo
  - `adminDeleteVehicle` - Deletar veículo
  - `adminBulkUpdateVehicleStatus` - Bulk operations (ativar/desativar múltiplos)
  - `adminTransferVehicle` - Transferir veículo entre operações

### MNY-157: CRUD Dispositivos (Admin)
- **Query:** `adminAllDevices(filter, pagination)` com status
- **Mutation:**
  - `adminCreateDevice` - Criar dispositivo
  - `adminUpdateDevice` - Atualizar dispositivo
  - `adminActivateDevice` - Ativar dispositivo
  - `adminDeactivateDevice` - Desativar dispositivo
  - `adminAssignDeviceToVehicle` - Vincular device a vehicle

## Segurança

Todas as operações administrativas requerem o papel de `SUPER_ADMIN`. O módulo utiliza:
- `@Roles(UserRole.SUPER_ADMIN)` decorator para controle de acesso
- `TenantContext.isSuperAdmin()` para validação adicional no service
- Permissões granulares via RBAC

## Paginação

Todas as queries de listagem suportam paginação via `AdminPaginationInput`:
```graphql
input AdminPaginationInput {
  page: Int! = 1
  limit: Int! = 20
}
```

Retorno utiliza Connection pattern:
```graphql
type AdminUserConnection {
  edges: [AdminUserEdge!]!
  pageInfo: PageInfo!
}
```

## Filtros

Cada entidade possui filtros específicos:
- **Users:** role, status, tenantId, search
- **Tenants:** status, search
- **Operations:** status, tenantId, search
- **Vehicles:** status, operationId, tenantId, search, plate, model, type
- **Devices:** registrationStatus, tenantId, search, imei, isActive

## Exemplos de Uso

### Listar todos os tenants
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

### Criar usuário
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

### Bulk update de veículos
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
