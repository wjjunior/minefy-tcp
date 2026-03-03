# MNY-17: Painel Administrativo Frontend

Este módulo implementa o Painel Administrativo completo para a plataforma Minefy TCP.

## Estrutura

```
app/admin/
├── components/           # Componentes reutilizáveis
│   ├── AdminLayout.tsx   # Layout principal com sidebar/header
│   ├── AdminSidebar.tsx  # Navegação lateral
│   ├── AdminHeader.tsx   # Header com breadcrumbs e user menu
│   └── PermissionGuard.tsx # Componente de controle de permissões
├── context/             # Contextos React
│   └── AuthContext.tsx  # Contexto de autenticação
├── hooks/               # Custom hooks
│   └── usePermissions.ts # Hook para verificar permissões
├── types/               # Definições de tipos
│   ├── rbac.ts          # RBAC types (roles, permissions)
│   └── index.ts         # Types das entidades
├── graphql/             # Queries e mutations
│   ├── queries.ts       # GraphQL queries
│   └── mutations.ts     # GraphQL mutations
├── tenants/             # CRUD Tenants
├── users/               # CRUD Users
├── operations/          # CRUD Operations
├── vehicles/            # CRUD Vehicles (com bulk actions)
├── devices/             # CRUD Devices
├── access-denied/       # Página de acesso negado
├── login/               # Página de login
├── layout.tsx           # Root layout com AuthProvider
├── page.tsx             # Dashboard
└── README.md            # Esta documentação
```

## Funcionalidades Implementadas

### MNY-152: Layout Admin
- ✅ Sidebar de navegação (Tenants, Users, Operations, Vehicles, Devices)
- ✅ Header com usuário logado e logout
- ✅ Layout responsivo (mobile-friendly)
- ✅ Breadcrumbs dinâmicos

### MNY-158: Permissões e RBAC na UI
- ✅ Componente PermissionGuard (mostrar/esconder baseado em role)
- ✅ Roles: super_admin, owner, admin, operator, viewer
- ✅ Página de acesso negado (/admin/access-denied)

### CRUD Pages

#### Tenants
- ✅ Lista com filtros e busca
- ✅ Formulário de criação
- ✅ Página de detalhes com estatísticas
- ✅ Ações: Editar, Suspender, Cancelar, Excluir

#### Users
- ✅ Lista com filtros (role, status)
- ✅ Página de convite (/admin/users/invite)
- ✅ Modal de reset de senha
- ✅ Ações: Editar, Desativar

#### Operations
- ✅ Lista com filtros
- ✅ Formulário de criação/edição
- ✅ Atribuição de tenant
- ✅ Ações: Editar, Excluir, Atribuir Tenant

#### Vehicles
- ✅ Lista com filtros
- ✅ Bulk actions (seleção múltipla)
- ✅ Transferência entre operações
- ✅ Ações: Editar, Excluir, Transferir

#### Devices
- ✅ Lista com filtros
- ✅ Ativação/Desativação
- ✅ Associação com tenant
- ✅ Ações: Editar, Ativar, Desativar, Excluir

## RBAC - Matrix de Permissões

| Permissão | super_admin | owner | admin | operator | viewer |
|-----------|-------------|-------|-------|----------|--------|
| TENANT_* | ✅ | ✅ READ/UPDATE | ❌ | ❌ | ❌ |
| USER_* | ✅ | ✅ | ✅ CREATE/READ/UPDATE | ❌ | ❌ |
| OPERATION_* | ✅ | ✅ | ✅ | READ | READ |
| VEHICLE_* | ✅ | ✅ | ✅ | READ | READ |
| DEVICE_* | ✅ | ✅ | ✅ | READ | READ |

## Uso do PermissionGuard

```tsx
// Verificar uma permissão
<PermissionGuard permission={Permission.USER_CREATE}>
  <CreateUserButton />
</PermissionGuard>

// Verificar qualquer permissão (OR)
<PermissionGuard permissions={[Permission.USER_CREATE, Permission.USER_UPDATE]}>
  <UserActions />
</PermissionGuard>

// Verificar papel específico
<PermissionGuard role="admin">
  <AdminOnlyFeature />
</PermissionGuard>

// Com fallback
<PermissionGuard 
  permission={Permission.USER_DELETE}
  fallback={<DisabledButton />}
>
  <DeleteButton />
</PermissionGuard>

// Esconder completamente
<PermissionGuard permission={Permission.USER_DELETE} hideOnDeny>
  <DeleteButton />
</PermissionGuard>
```

## Uso do usePermissions Hook

```tsx
const { can, canAny, canAll, isAdmin, getRole } = usePermissions();

// Verificar permissão
if (can(Permission.USER_CREATE)) { ... }

// Verificar papel
if (isAdmin()) { ... }

// Obter papel atual
const role = getRole();
```

## Rotas

| Rota | Descrição | Permissão |
|------|-----------|-----------|
| /admin | Dashboard | Autenticado |
| /admin/login | Login | Público |
| /admin/tenants | Lista Tenants | TENANT_READ |
| /admin/tenants/new | Criar Tenant | TENANT_CREATE |
| /admin/tenants/[id] | Detalhes Tenant | TENANT_READ |
| /admin/users | Lista Users | USER_READ |
| /admin/users/invite | Convidar User | USER_CREATE |
| /admin/operations | Lista Operations | OPERATION_READ |
| /admin/vehicles | Lista Vehicles | VEHICLE_READ |
| /admin/devices | Lista Devices | DEVICE_READ |
| /admin/access-denied | Acesso Negado | Público |

## Dependências

- @apollo/client - GraphQL client
- lucide-react - Ícones
- next - Framework
- react/react-dom - React

## Integração com Backend

As queries e mutations GraphQL estão definidas em:
- `graphql/queries.ts` - Queries
- `graphql/mutations.ts` - Mutations

O backend deve expor o schema GraphQL conforme definido em:
- `platform/src/tenants/tenants.resolver.ts`
- `platform/src/users/users.resolver.ts`
- `platform/src/operations/operations.resolver.ts`
- `platform/src/vehicles/vehicles.resolver.ts`
- `platform/src/devices/devices.resolver.ts`
