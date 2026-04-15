'use client';

import { useState, useCallback } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import Link from 'next/link';
import {
  Search,
  MoreVertical,
  Edit,
  Trash2,
  UserPlus,
  Key,
  Users,
  AlertCircle,
  CheckCircle,
  XCircle,
  Clock,
  X
} from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import { PermissionGuard } from '../components/PermissionGuard';
import { GET_USERS } from '../graphql/queries';
import { DEACTIVATE_USER, ACTIVATE_USER, RESET_USER_PASSWORD, ADMIN_UPDATE_USER, IMPERSONATE_USER } from '../graphql/mutations';
import { GET_TENANTS } from '../graphql/queries';
import { Permission, UserRole, UserStatus } from '../types/rbac';
import { useAuth } from '../context/AuthContext';
import { Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import type { User } from '../types';

const statusConfig = {
  active: { label: 'Ativo', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  inactive: { label: 'Inativo', color: 'bg-gray-100 text-gray-700', icon: XCircle },
  invited: { label: 'Convidado', color: 'bg-blue-100 text-blue-700', icon: Clock },
};

const roleLabels: Record<string, string> = {
  super_admin: 'Super Admin',
  owner: 'Proprietário',
  admin: 'Administrador',
  operator: 'Operador',
  viewer: 'Visualizador',
};

/**
 * Local result shape for the `adminImpersonateUser` mutation.
 *
 * The platform schema does not export an explicit named type for the
 * impersonation response, so we mirror the fields selected in the gql
 * document (`web/app/admin/graphql/mutations.ts`) here. This removes the
 * previous `as Record<string, any>` cast and makes the mutation payload
 * self-documenting at the call site.
 */
interface ImpersonateUserMutationResult {
  adminImpersonateUser: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    user: {
      id: string | number;
      name: string;
      email: string;
      role: string;
      tenantId: number | null;
    };
  } | null;
}

interface TenantsQueryResult {
  tenants: Array<{ id: number; name: string }> | null;
}

interface UsersQueryResult {
  users: User[] | null;
}

export default function UsersListPage() {
  const { impersonate, user: currentUser } = useAuth();
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [menuOpen, setMenuOpen] = useState<number | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number }>({ top: 0, right: 0 });
  const [resetPasswordModalOpen, setResetPasswordModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState({ name: '', phone: '', role: '', tenantId: '' });
  const [editError, setEditError] = useState('');
  const [resetPasswordForm, setResetPasswordForm] = useState({ newPassword: '' });
  const [resetPasswordError, setResetPasswordError] = useState('');
  const [resetPasswordSuccess, setResetPasswordSuccess] = useState(false);

  const { data, loading, error, refetch } = useQuery<UsersQueryResult>(GET_USERS, {
    variables: {
      filter: {
        role: roleFilter ? roleFilter.toUpperCase() : undefined,
        status: statusFilter ? statusFilter.toUpperCase() : undefined,
        search: search || undefined,
      },
    },
  });

  const [deactivateUser] = useMutation(DEACTIVATE_USER, {
    onCompleted: () => refetch(),
  });

  const [activateUser] = useMutation(ACTIVATE_USER, {
    onCompleted: () => refetch(),
  });

  const [resetUserPassword, { loading: resettingPassword }] = useMutation(RESET_USER_PASSWORD);

  const { data: tenantsData } = useQuery<TenantsQueryResult>(GET_TENANTS);
  const tenants = tenantsData?.tenants ?? [];

  const [updateUser, { loading: updating }] = useMutation(ADMIN_UPDATE_USER, {
    onCompleted: () => {
      refetch();
      setEditModalOpen(false);
      setEditingUser(null);
      setEditError('');
    },
    onError: (err) => {
      setEditError(err.message);
    },
  });

  const [impersonateUser] = useMutation<ImpersonateUserMutationResult>(IMPERSONATE_USER, {
    onError: (err) => {
      toast.error(err.message || 'Erro ao impersonar usuario');
    },
  });

  const handleImpersonate = async (userId: number) => {
    setMenuOpen(null);
    const result = await impersonateUser({ variables: { id: userId.toString() } });
    const impersonateData = result.data?.adminImpersonateUser;
    if (impersonateData) {
      impersonate(impersonateData.accessToken, impersonateData.refreshToken, impersonateData.user);
    }
  };

  const users: User[] = data?.users ?? [];

  const toggleMenu = useCallback((userId: number, e: React.MouseEvent<HTMLButtonElement>) => {
    if (menuOpen === userId) {
      setMenuOpen(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setMenuPos({
      top: rect.bottom + 4,
      right: window.innerWidth - rect.right,
    });
    setMenuOpen(userId);
  }, [menuOpen]);

  const menuUser = menuOpen !== null ? users.find(u => u.id === menuOpen) : null;

  const handleDeactivate = async (id: number) => {
    if (confirm('Tem certeza que deseja desativar este usuário?')) {
      await deactivateUser({ variables: { id: id.toString() } });
    }
  };

  const handleActivate = async (id: number) => {
    if (confirm('Tem certeza que deseja reativar este usuário?')) {
      await activateUser({ variables: { id: id.toString() } });
    }
  };

  const openResetPasswordModal = (user: User) => {
    setSelectedUser(user);
    setResetPasswordForm({ newPassword: '' });
    setResetPasswordError('');
    setResetPasswordSuccess(false);
    setResetPasswordModalOpen(true);
    setMenuOpen(null);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    if (resetPasswordForm.newPassword.length < 6) {
      setResetPasswordError('Senha deve ter no mínimo 6 caracteres');
      return;
    }
    try {
      await resetUserPassword({
        variables: {
          id: selectedUser.id.toString(),
          input: { newPassword: resetPasswordForm.newPassword },
        },
      });
      setResetPasswordSuccess(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao resetar senha';
      setResetPasswordError(message);
    }
  };

  const openEditModal = (user: User) => {
    setEditingUser(user);
    setEditForm({
      name: user.name,
      phone: user.phone || '',
      role: user.role,
      tenantId: user.tenantId ? user.tenantId.toString() : '',
    });
    setEditError('');
    setEditModalOpen(true);
    setMenuOpen(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    await updateUser({
      variables: {
        id: editingUser.id.toString(),
        input: {
          name: editForm.name || undefined,
          phone: editForm.phone || undefined,
          role: editForm.role ? editForm.role.toUpperCase() : undefined,
          tenantId: editForm.tenantId ? parseInt(editForm.tenantId) : undefined,
        },
      },
    });
  };

  return (
    <AdminLayout breadcrumbs={[{ label: 'Usuários' }]}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Usuários</h1>
            <p className="text-gray-500 mt-1">Gerencie os usuários do sistema</p>
          </div>
          <PermissionGuard permissions={[Permission.USER_CREATE]}>
            <Link
              href="/admin/users/invite"
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Convidar Usuário
            </Link>
          </PermissionGuard>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar usuários..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Todos os papéis</option>
            <option value="owner">Proprietário</option>
            <option value="admin">Administrador</option>
            <option value="operator">Operador</option>
            <option value="viewer">Visualizador</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Todos os status</option>
            <option value="active">Ativo</option>
            <option value="inactive">Inativo</option>
            <option value="invited">Convidado</option>
          </select>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <p className="text-red-800">Erro ao carregar usuários: {error.message}</p>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="bg-white rounded-xl border border-gray-200">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Carregando...</div>
          ) : users.length === 0 ? (
            <div className="p-8 text-center">
              <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-1">Nenhum usuário encontrado</h3>
              <p className="text-gray-500">Convide um novo usuário para começar</p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Usuário</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Papel</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Status</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Tenant</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Último Login</th>
                      <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {users.map((user) => {
                      const status = statusConfig[user.status?.toLowerCase() as keyof typeof statusConfig] || statusConfig.active;
                      const StatusIcon = status.icon;

                      return (
                        <tr key={user.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                                <span className="text-blue-700 font-medium">
                                  {user.name.charAt(0).toUpperCase()}
                                </span>
                              </div>
                              <div>
                                <Link href={`/admin/users/${user.id}`} className="font-medium text-gray-900 hover:text-blue-600">
                                  {user.name}
                                </Link>
                                <p className="text-sm text-gray-500">{user.email}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                              {roleLabels[user.role] || user.role}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                              <StatusIcon className="w-3 h-3" />
                              {status.label}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-gray-600">{user.tenant?.name || '-'}</td>
                          <td className="px-6 py-4 text-gray-600">
                            {user.lastLogin
                              ? new Date(user.lastLogin).toLocaleDateString('pt-BR')
                              : 'Nunca'
                            }
                          </td>
                          <td className="px-6 py-4 text-right">
                            <PermissionGuard
                              permissions={[Permission.USER_UPDATE, Permission.USER_DELETE]}
                              hideOnDeny
                            >
                              <button
                                onClick={(e) => toggleMenu(user.id, e)}
                                className="p-2 hover:bg-gray-100 rounded-lg"
                              >
                                <MoreVertical className="w-4 h-4 text-gray-500" />
                              </button>
                            </PermissionGuard>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="lg:hidden divide-y divide-gray-200">
                {users.map((user) => {
                  const status = statusConfig[user.status?.toLowerCase() as keyof typeof statusConfig] || statusConfig.active;
                  const StatusIcon = status.icon;

                  return (
                    <div key={user.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center shrink-0">
                              <span className="text-blue-700 font-medium">
                                {user.name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <div className="min-w-0">
                              <Link href={`/admin/users/${user.id}`} className="font-medium text-gray-900 hover:text-blue-600">
                                {user.name}
                              </Link>
                              <p className="text-sm text-gray-500 truncate">{user.email}</p>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 ml-2 shrink-0">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                            <StatusIcon className="w-3 h-3" />
                            {status.label}
                          </span>
                          <PermissionGuard
                            permissions={[Permission.USER_UPDATE, Permission.USER_DELETE]}
                            hideOnDeny
                          >
                            <button
                              onClick={(e) => toggleMenu(user.id, e)}
                              className="p-2 hover:bg-gray-100 rounded-lg"
                            >
                              <MoreVertical className="w-4 h-4 text-gray-500" />
                            </button>
                          </PermissionGuard>
                        </div>
                      </div>
                      <div className="flex gap-4 text-sm text-gray-500">
                        <span>{roleLabels[user.role] || user.role}</span>
                        <span>{user.tenant?.name || '-'}</span>
                        <span>{user.lastLogin ? new Date(user.lastLogin).toLocaleDateString('pt-BR') : 'Nunca'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Actions Dropdown (fixed position, never clipped) */}
      {menuUser && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setMenuOpen(null)}
          />
          <div
            className="fixed z-40 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1"
            style={{ top: menuPos.top, right: menuPos.right }}
          >
            <PermissionGuard permission={Permission.USER_UPDATE}>
              <button
                onClick={() => openEditModal(menuUser)}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                <Edit className="w-4 h-4" />
                Editar
              </button>
            </PermissionGuard>

            <PermissionGuard permission={Permission.USER_UPDATE}>
              <button
                onClick={() => { openResetPasswordModal(menuUser); }}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-blue-600 hover:bg-blue-50"
              >
                <Key className="w-4 h-4" />
                Resetar Senha
              </button>
            </PermissionGuard>

            {currentUser?.role === 'super_admin' && menuUser.role?.toLowerCase() !== 'super_admin' && menuUser.status?.toLowerCase() === 'active' && (
              <button
                onClick={() => handleImpersonate(menuUser.id)}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-amber-600 hover:bg-amber-50"
              >
                <Eye className="w-4 h-4" />
                Impersonar
              </button>
            )}

            {menuUser.status?.toLowerCase() === 'inactive' ? (
              <PermissionGuard permission={Permission.USER_UPDATE}>
                <button
                  onClick={() => { handleActivate(menuUser.id); setMenuOpen(null); }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-green-600 hover:bg-green-50"
                >
                  <CheckCircle className="w-4 h-4" />
                  Reativar
                </button>
              </PermissionGuard>
            ) : (
              <PermissionGuard permission={Permission.USER_DELETE}>
                <button
                  onClick={() => { handleDeactivate(menuUser.id); setMenuOpen(null); }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                  Desativar
                </button>
              </PermissionGuard>
            )}
          </div>
        </>
      )}

      {/* Edit User Modal */}
      {editModalOpen && editingUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">Editar Usuário</h2>
              <button
                onClick={() => { setEditModalOpen(false); setEditingUser(null); setEditError(''); }}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            {editError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {editError}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Nome</label>
                <input
                  type="text"
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Telefone</label>
                <input
                  type="text"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Papel</label>
                <select
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="owner">Proprietário</option>
                  <option value="admin">Administrador</option>
                  <option value="operator">Operador</option>
                  <option value="viewer">Visualizador</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tenant</label>
                <select
                  value={editForm.tenantId}
                  onChange={(e) => setEditForm({ ...editForm, tenantId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="">Sem tenant</option>
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setEditModalOpen(false); setEditingUser(null); setEditError(''); }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={updating}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {updating ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetPasswordModalOpen && selectedUser && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">Resetar Senha</h2>
              <button
                onClick={() => { setResetPasswordModalOpen(false); setSelectedUser(null); }}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            {resetPasswordSuccess ? (
              <div className="space-y-4">
                <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
                  Senha de <strong>{selectedUser.name}</strong> resetada com sucesso.
                </div>
                <div className="flex justify-end">
                  <button
                    onClick={() => { setResetPasswordModalOpen(false); setSelectedUser(null); }}
                    className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <p className="text-sm text-gray-600">
                  Definir nova senha para <strong>{selectedUser.name}</strong> ({selectedUser.email})
                </p>

                {resetPasswordError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                    {resetPasswordError}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Nova Senha</label>
                  <input
                    type="password"
                    value={resetPasswordForm.newPassword}
                    onChange={(e) => setResetPasswordForm({ newPassword: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Mínimo 6 caracteres"
                    required
                    minLength={6}
                  />
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => { setResetPasswordModalOpen(false); setSelectedUser(null); }}
                    className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={resettingPassword}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                  >
                    {resettingPassword ? 'Resetando...' : 'Resetar Senha'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
