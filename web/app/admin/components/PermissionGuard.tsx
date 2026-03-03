'use client';

import { ReactNode } from 'react';
import { usePermissions } from '../hooks/usePermissions';
import { Permission } from '../types/rbac';

interface PermissionGuardProps {
  /**
   * Permissão necessária para renderizar o conteúdo
   */
  permission?: Permission;
  /**
   * Lista de permissões - qualquer uma permite acesso (OR)
   */
  permissions?: Permission[];
  /**
   * Lista de permissões - todas são necessárias (AND)
   */
  requireAll?: Permission[];
  /**
   * Papel necessário para renderizar o conteúdo
   */
  role?: 'super_admin' | 'owner' | 'admin' | 'operator' | 'viewer';
  /**
   * Papeis permitidos
   */
  roles?: string[];
  /**
   * Conteúdo a ser renderizado se as permissões forem satisfeitas
   */
  children: ReactNode;
  /**
   * Conteúdo alternativo a ser renderizado se as permissões não forem satisfeitas
   */
  fallback?: ReactNode;
  /**
   * Se true, não renderiza nada em vez do fallback
   */
  hideOnDeny?: boolean;
}

/**
 * PermissionGuard Component
 * 
 * Controla a renderização de componentes baseado nas permissões do usuário.
 * 
 * Exemplos de uso:
 * 
 * 1. Verificar uma permissão específica:
 *    <PermissionGuard permission={Permission.USER_CREATE}>
 *      <CreateUserButton />
 *    </PermissionGuard>
 * 
 * 2. Verificar qualquer permissão na lista (OR):
 *    <PermissionGuard permissions={[Permission.USER_CREATE, Permission.USER_UPDATE]}>
 *      <UserActions />
 *    </PermissionGuard>
 * 
 * 3. Verificar todas as permissões na lista (AND):
 *    <PermissionGuard requireAll={[Permission.USER_CREATE, Permission.TENANT_READ]}>
 *      <CreateTenantUserButton />
 *    </PermissionGuard>
 * 
 * 4. Verificar papel específico:
 *    <PermissionGuard role="admin">
 *      <AdminPanel />
 *    </PermissionGuard>
 * 
 * 5. Com fallback personalizado:
 *    <PermissionGuard permission={Permission.USER_DELETE} fallback={<DisabledDeleteButton />}>
 *      <DeleteUserButton />
 *    </PermissionGuard>
 * 
 * 6. Esconder completamente se sem permissão:
 *    <PermissionGuard permission={Permission.USER_DELETE} hideOnDeny>
 *      <DeleteButton />
 *    </PermissionGuard>
 */
export function PermissionGuard({
  permission,
  permissions,
  requireAll,
  role,
  roles,
  children,
  fallback = null,
  hideOnDeny = false,
}: PermissionGuardProps) {
  const { can, canAny, canAll, getRole } = usePermissions();

  let hasAccess = false;

  // Verificar permissão única
  if (permission) {
    hasAccess = can(permission);
  }
  // Verificar qualquer permissão (OR)
  else if (permissions && permissions.length > 0) {
    hasAccess = canAny(permissions);
  }
  // Verificar todas as permissões (AND)
  else if (requireAll && requireAll.length > 0) {
    hasAccess = canAll(requireAll);
  }
  // Verificar papel específico
  else if (role) {
    hasAccess = getRole() === role;
  }
  // Verificar múltiplos papéis
  else if (roles && roles.length > 0) {
    hasAccess = roles.includes(getRole() || '');
  }
  // Se nenhuma restrição foi definida, permitir acesso
  else {
    hasAccess = true;
  }

  if (hasAccess) {
    return <>{children}</>;
  }

  if (hideOnDeny) {
    return null;
  }

  return <>{fallback}</>;
}

/**
 * Higher-Order Component para proteger componentes com permissões
 * 
 * Uso:
 * const ProtectedButton = withPermission(DeleteButton, Permission.USER_DELETE);
 */
export function withPermission<T extends object>(
  Component: React.ComponentType<T>,
  requiredPermission: Permission,
  fallback?: ReactNode
) {
  return function PermissionWrappedComponent(props: T) {
    return (
      <PermissionGuard permission={requiredPermission} fallback={fallback}>
        <Component {...props} />
      </PermissionGuard>
    );
  };
}

/**
 * Higher-Order Component para proteger componentes com papel
 * 
 * Uso:
 * const AdminOnlyButton = withRole(SensitiveButton, 'admin');
 */
export function withRole<T extends object>(
  Component: React.ComponentType<T>,
  requiredRole: 'super_admin' | 'owner' | 'admin' | 'operator' | 'viewer',
  fallback?: ReactNode
) {
  return function RoleWrappedComponent(props: T) {
    return (
      <PermissionGuard role={requiredRole} fallback={fallback}>
        <Component {...props} />
      </PermissionGuard>
    );
  };
}
