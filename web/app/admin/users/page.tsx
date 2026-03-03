'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import Link from 'next/link';
import { 
  Plus, 
  Search, 
  MoreVertical, 
  Edit, 
  Trash2, 
  UserPlus,
  Mail,
  Key,
  Users,
  AlertCircle,
  CheckCircle,
  XCircle,
  Clock
} from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import { PermissionGuard } from '../components/PermissionGuard';
import { GET_USERS } from '../graphql/queries';
import { DEACTIVATE_USER, RESET_USER_PASSWORD } from '../graphql/mutations';
import { Permission, UserRole, UserStatus } from '../types/rbac';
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

export default function UsersListPage() {
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [menuOpen, setMenuOpen] = useState<number | null>(null);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [resetPasswordModalOpen, setResetPasswordModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);

  const { data, loading, error, refetch } = useQuery(GET_USERS, {
    variables: {
      filter: {
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        search: search || undefined,
      },
    },
  });

  const [deactivateUser] = useMutation(DEACTIVATE_USER, {
    onCompleted: () => refetch(),
  });

  const [resetUserPassword] = useMutation(RESET_USER_PASSWORD);

  const users: User[] = (data as { users?: User[] })?.users || [];

  const handleDeactivate = async (id: number) => {
    if (confirm('Tem certeza que deseja desativar este usuário?')) {
      await deactivateUser({ variables: { id: id.toString() } });
    }
  };

  const openResetPasswordModal = (user: User) => {
    setSelectedUser(user);
    setResetPasswordModalOpen(true);
    setMenuOpen(null);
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
            <button
              onClick={() => setInviteModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <UserPlus className="w-4 h-4" />
              Convidar Usuário
            </button>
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

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Carregando...</div>
          ) : users.length === 0 ? (
            <div className="p-8 text-center">
              <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-1">Nenhum usuário encontrado</h3>
              <p className="text-gray-500">Convide um novo usuário para começar</p>
            </div>
          ) : (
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
                  const status = statusConfig[user.status as keyof typeof statusConfig] || statusConfig.active;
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
                        <div className="relative inline-block">
                          <PermissionGuard 
                            permissions={[Permission.USER_UPDATE, Permission.USER_DELETE]}
                            hideOnDeny
                          >
                            <button
                              onClick={() => setMenuOpen(menuOpen === user.id ? null : user.id)}
                              className="p-2 hover:bg-gray-100 rounded-lg"
                            >
                              <MoreVertical className="w-4 h-4 text-gray-500" />
                            </button>
                          </PermissionGuard>
                          
                          {menuOpen === user.id && (
                            <>
                              <div 
                                className="fixed inset-0 z-10"
                                onClick={() => setMenuOpen(null)}
                              />
                              <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-20 py-1">
                                <PermissionGuard permission={Permission.USER_UPDATE}>
                                  <Link
                                    href={`/admin/users/${user.id}/edit`}
                                    className="flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                                    onClick={() => setMenuOpen(null)}
                                  >
                                    <Edit className="w-4 h-4" />
                                    Editar
                                  </Link>
                                </PermissionGuard>
                                
                                <PermissionGuard permission={Permission.USER_UPDATE}>
                                  <button
                                    onClick={() => { openResetPasswordModal(user); }}
                                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-blue-600 hover:bg-blue-50"
                                  >
                                    <Key className="w-4 h-4" />
                                    Resetar Senha
                                  </button>
                                </PermissionGuard>
                                
                                {user.status !== 'inactive' && (
                                  <PermissionGuard permission={Permission.USER_DELETE}>
                                    <button
                                      onClick={() => { handleDeactivate(user.id); setMenuOpen(null); }}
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
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Invite Modal - Will be implemented separately */}
      {inviteModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-4">Convidar Usuário</h2>
            <p className="text-gray-600 mb-6">
              Modal de convite será implementado em componente separado.
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setInviteModalOpen(false)}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                Cancelar
              </button>
              <Link
                href="/admin/users/invite"
                onClick={() => setInviteModalOpen(false)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Ir para página de convite
              </Link>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
