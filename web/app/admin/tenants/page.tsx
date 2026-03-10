'use client';

import { useState, useCallback, useRef } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import Link from 'next/link';
import {
  Plus,
  Search,
  MoreVertical,
  Edit,
  Trash2,
  Power,
  Building2,
  AlertCircle,
  CheckCircle,
  XCircle,
  Clock,
  X
} from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import { PermissionGuard } from '../components/PermissionGuard';
import { GET_TENANTS } from '../graphql/queries';
import { DELETE_TENANT, SUSPEND_TENANT, CANCEL_TENANT, ACTIVATE_TENANT, UPDATE_TENANT } from '../graphql/mutations';
import { Permission } from '../types/rbac';
import type { Tenant } from '../types';

const statusConfig = {
  active: { label: 'Ativo', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  suspended: { label: 'Suspenso', color: 'bg-yellow-100 text-yellow-700', icon: Clock },
  cancelled: { label: 'Cancelado', color: 'bg-red-100 text-red-700', icon: XCircle },
  trial: { label: 'Trial', color: 'bg-blue-100 text-blue-700', icon: Clock },
};

export default function TenantsListPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [menuOpen, setMenuOpen] = useState<number | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number }>({ top: 0, right: 0 });
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [editForm, setEditForm] = useState({ name: '', email: '', phone: '' });
  const [editError, setEditError] = useState('');

  const { data, loading, error, refetch } = useQuery(GET_TENANTS, {
    variables: {
      filter: {
        status: statusFilter ? statusFilter.toUpperCase() : undefined,
        search: search || undefined,
      },
    },
  });

  const [deleteTenant] = useMutation(DELETE_TENANT, {
    onCompleted: () => refetch(),
  });

  const [suspendTenant] = useMutation(SUSPEND_TENANT, {
    onCompleted: () => refetch(),
  });

  const [cancelTenant] = useMutation(CANCEL_TENANT, {
    onCompleted: () => refetch(),
  });

  const [activateTenant] = useMutation(ACTIVATE_TENANT, {
    onCompleted: () => refetch(),
  });

  const [updateTenant, { loading: updating }] = useMutation(UPDATE_TENANT, {
    onCompleted: () => {
      refetch();
      setEditModalOpen(false);
      setEditingTenant(null);
      setEditError('');
    },
    onError: (err) => {
      setEditError(err.message);
    },
  });

  const tenants: Tenant[] = (data as { tenants?: Tenant[] })?.tenants || [];

  const handleDelete = async (id: number) => {
    if (confirm('Tem certeza que deseja excluir este tenant?')) {
      await deleteTenant({ variables: { id: id.toString() } });
    }
  };

  const handleSuspend = async (id: number) => {
    if (confirm('Tem certeza que deseja suspender este tenant?')) {
      await suspendTenant({ variables: { id: id.toString() } });
    }
  };

  const handleCancel = async (id: number) => {
    if (confirm('Tem certeza que deseja cancelar este tenant?')) {
      await cancelTenant({ variables: { id: id.toString() } });
    }
  };

  const handleActivate = async (id: number) => {
    if (confirm('Tem certeza que deseja reativar este tenant?')) {
      await activateTenant({ variables: { id: id.toString() } });
    }
  };

  const toggleMenu = useCallback((tenantId: number, e: React.MouseEvent<HTMLButtonElement>) => {
    if (menuOpen === tenantId) {
      setMenuOpen(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setMenuPos({
      top: rect.bottom + 4,
      right: window.innerWidth - rect.right,
    });
    setMenuOpen(tenantId);
  }, [menuOpen]);

  const openEditModal = (tenant: Tenant) => {
    setEditingTenant(tenant);
    setEditForm({
      name: tenant.name,
      email: tenant.email || '',
      phone: tenant.phone || '',
    });
    setEditError('');
    setEditModalOpen(true);
    setMenuOpen(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTenant) return;

    await updateTenant({
      variables: {
        id: editingTenant.id.toString(),
        input: {
          name: editForm.name || undefined,
          email: editForm.email || undefined,
          phone: editForm.phone || undefined,
        },
      },
    });
  };

  const menuTenant = menuOpen !== null ? tenants.find(t => t.id === menuOpen) : null;

  return (
    <AdminLayout breadcrumbs={[{ label: 'Tenants' }]}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Tenants</h1>
            <p className="text-gray-500 mt-1">Gerencie as organizações do sistema</p>
          </div>
          <PermissionGuard permission={Permission.TENANT_CREATE}>
            <Link
              href="/admin/tenants/new"
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Novo Tenant
            </Link>
          </PermissionGuard>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar tenants..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Todos os status</option>
            <option value="active">Ativo</option>
            <option value="suspended">Suspenso</option>
            <option value="cancelled">Cancelado</option>
            <option value="trial">Trial</option>
          </select>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <p className="text-red-800">Erro ao carregar tenants: {error.message}</p>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="bg-white rounded-xl border border-gray-200">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Carregando...</div>
          ) : tenants.length === 0 ? (
            <div className="p-8 text-center">
              <Building2 className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-1">Nenhum tenant encontrado</h3>
              <p className="text-gray-500">Crie um novo tenant para começar</p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Nome</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Email</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Status</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Usuários</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Operações</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Dispositivos</th>
                      <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {tenants.map((tenant) => {
                      const tenantStatus = tenant.status?.toLowerCase() as keyof typeof statusConfig;
                      const status = statusConfig[tenantStatus] || statusConfig.active;
                      const StatusIcon = status.icon;

                      return (
                        <tr key={tenant.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4">
                            <div>
                              <Link href={`/admin/tenants/${tenant.id}`} className="font-medium text-gray-900 hover:text-blue-600">
                                {tenant.name}
                              </Link>
                              <p className="text-sm text-gray-500">{tenant.cnpj || 'Sem CNPJ'}</p>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-gray-600">{tenant.email || '—'}</td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                              <StatusIcon className="w-3 h-3" />
                              {status.label}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-gray-600">{tenant.users?.length || 0}</td>
                          <td className="px-6 py-4 text-gray-600">{tenant.operations?.length || 0}</td>
                          <td className="px-6 py-4 text-gray-600">{tenant.devices?.length || 0}</td>
                          <td className="px-6 py-4 text-right">
                            <PermissionGuard
                              permissions={[Permission.TENANT_UPDATE, Permission.TENANT_DELETE]}
                              hideOnDeny
                            >
                              <button
                                onClick={(e) => toggleMenu(tenant.id, e)}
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
                {tenants.map((tenant) => {
                  const tenantStatus = tenant.status?.toLowerCase() as keyof typeof statusConfig;
                  const status = statusConfig[tenantStatus] || statusConfig.active;
                  const StatusIcon = status.icon;

                  return (
                    <div key={tenant.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="min-w-0 flex-1">
                          <Link href={`/admin/tenants/${tenant.id}`} className="font-medium text-gray-900 hover:text-blue-600">
                            {tenant.name}
                          </Link>
                          <p className="text-sm text-gray-500 truncate">{tenant.cnpj || 'Sem CNPJ'}</p>
                          {tenant.email && (
                            <p className="text-sm text-gray-500 truncate">{tenant.email}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 ml-2 shrink-0">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                            <StatusIcon className="w-3 h-3" />
                            {status.label}
                          </span>
                          <PermissionGuard
                            permissions={[Permission.TENANT_UPDATE, Permission.TENANT_DELETE]}
                            hideOnDeny
                          >
                            <button
                              onClick={(e) => toggleMenu(tenant.id, e)}
                              className="p-2 hover:bg-gray-100 rounded-lg"
                            >
                              <MoreVertical className="w-4 h-4 text-gray-500" />
                            </button>
                          </PermissionGuard>
                        </div>
                      </div>
                      <div className="flex gap-4 text-sm text-gray-500">
                        <span>{tenant.users?.length || 0} usuários</span>
                        <span>{tenant.operations?.length || 0} operações</span>
                        <span>{tenant.devices?.length || 0} dispositivos</span>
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
      {menuTenant && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setMenuOpen(null)}
          />
          <div
            className="fixed z-40 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1"
            style={{ top: menuPos.top, right: menuPos.right }}
          >
            <PermissionGuard permission={Permission.TENANT_UPDATE}>
              <button
                onClick={() => openEditModal(menuTenant)}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                <Edit className="w-4 h-4" />
                Editar
              </button>
            </PermissionGuard>

            {menuTenant.status?.toLowerCase() === 'active' && (
              <button
                onClick={() => { handleSuspend(menuTenant.id); setMenuOpen(null); }}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-yellow-600 hover:bg-yellow-50"
              >
                <Power className="w-4 h-4" />
                Suspender
              </button>
            )}

            {menuTenant.status?.toLowerCase() !== 'active' && (
              <button
                onClick={() => { handleActivate(menuTenant.id); setMenuOpen(null); }}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-green-600 hover:bg-green-50"
              >
                <CheckCircle className="w-4 h-4" />
                Ativar
              </button>
            )}

            {menuTenant.status?.toLowerCase() !== 'cancelled' && (
              <button
                onClick={() => { handleCancel(menuTenant.id); setMenuOpen(null); }}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-orange-600 hover:bg-orange-50"
              >
                <XCircle className="w-4 h-4" />
                Cancelar
              </button>
            )}

            <PermissionGuard permission={Permission.TENANT_DELETE}>
              <button
                onClick={() => { handleDelete(menuTenant.id); setMenuOpen(null); }}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" />
                Excluir
              </button>
            </PermissionGuard>
          </div>
        </>
      )}

      {/* Edit Tenant Modal */}
      {editModalOpen && editingTenant && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">Editar Tenant</h2>
              <button
                onClick={() => { setEditModalOpen(false); setEditingTenant(null); setEditError(''); }}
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
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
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

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setEditModalOpen(false); setEditingTenant(null); setEditError(''); }}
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
    </AdminLayout>
  );
}
