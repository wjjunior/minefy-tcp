'use client';

import { useAuth } from '../context/AuthContext';
import { Permission } from '../types/rbac';

/**
 * Hook para verificar permissões do usuário atual
 * @returns Funções para verificar permissões
 */
export function usePermissions() {
  const { user, hasPermission } = useAuth();

  /**
   * Verifica se o usuário tem uma permissão específica
   */
  const can = (permission: Permission): boolean => {
    return hasPermission(permission);
  };

  /**
   * Verifica se o usuário tem alguma das permissões fornecidas
   */
  const canAny = (permissions: Permission[]): boolean => {
    return permissions.some(permission => hasPermission(permission));
  };

  /**
   * Verifica se o usuário tem todas as permissões fornecidas
   */
  const canAll = (permissions: Permission[]): boolean => {
    return permissions.every(permission => hasPermission(permission));
  };

  /**
   * Verifica se o usuário é super_admin
   */
  const isSuperAdmin = (): boolean => {
    return user?.role === 'super_admin';
  };

  /**
   * Verifica se o usuário é owner
   */
  const isOwner = (): boolean => {
    return user?.role === 'owner';
  };

  /**
   * Verifica se o usuário é admin
   */
  const isAdmin = (): boolean => {
    return user?.role === 'admin';
  };

  /**
   * Verifica se o usuário é operator
   */
  const isOperator = (): boolean => {
    return user?.role === 'operator';
  };

  /**
   * Verifica se o usuário é viewer
   */
  const isViewer = (): boolean => {
    return user?.role === 'viewer';
  };

  /**
   * Retorna o papel do usuário
   */
  const getRole = (): string | undefined => {
    return user?.role;
  };

  return {
    can,
    canAny,
    canAll,
    isSuperAdmin,
    isOwner,
    isAdmin,
    isOperator,
    isViewer,
    getRole,
    user,
  };
}
