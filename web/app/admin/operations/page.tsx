'use client';

import { useState, useCallback } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import Link from 'next/link';
import {
  Plus,
  Search,
  MoreVertical,
  Edit,
  Trash2,
  MapPin,
  Building2,
  AlertCircle,
  CheckCircle,
  XCircle,
  X
} from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import { PermissionGuard } from '../components/PermissionGuard';
import { GET_ADMIN_OPERATIONS, GET_TENANTS } from '../graphql/queries';
import { ADMIN_DELETE_OPERATION, ADMIN_UPDATE_OPERATION, ASSIGN_TENANT_TO_OPERATION } from '../graphql/mutations';
import { Permission } from '../types/rbac';
import type { Operation } from '../types';

const statusConfig: Record<string, { label: string; color: string; icon: typeof CheckCircle }> = {
  active: { label: 'Ativo', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  inactive: { label: 'Inativo', color: 'bg-gray-100 text-gray-700', icon: XCircle },
};

const typeLabels: Record<string, string> = {
  mining: 'Mineracao',
  MINING: 'Mineracao',
  factory: 'Fabrica',
  FACTORY: 'Fabrica',
  distribution: 'Distribuicao',
  DISTRIBUTION: 'Distribuicao',
  other: 'Outro',
  OTHER: 'Outro',
};

export default function OperationsListPage() {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [menuOpen, setMenuOpen] = useState<number | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number }>({ top: 0, right: 0 });
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingOp, setEditingOp] = useState<Operation | null>(null);
  const [editForm, setEditForm] = useState({ name: '', type: '', address: '', timezone: '', status: '' });
  const [editError, setEditError] = useState('');
  const [assignTenantModalOpen, setAssignTenantModalOpen] = useState(false);
  const [assigningOp, setAssigningOp] = useState<Operation | null>(null);
  const [assignTenantId, setAssignTenantId] = useState('');
  const [assignError, setAssignError] = useState('');
  const { data, loading, error, refetch } = useQuery(GET_ADMIN_OPERATIONS, {
    variables: {
      filter: {
        search: search || undefined,
        status: statusFilter ? statusFilter.toUpperCase() : undefined,
      },
      pagination: { page: 1, limit: 50 },
    },
  });

  const { data: tenantsData } = useQuery(GET_TENANTS);
  const tenants = (tenantsData as { tenants?: { id: number; name: string }[] })?.tenants || [];

  const [deleteOperation] = useMutation(ADMIN_DELETE_OPERATION, {
    onCompleted: () => refetch(),
  });

  const [updateOperation, { loading: updating }] = useMutation(ADMIN_UPDATE_OPERATION, {
    onCompleted: () => {
      refetch();
      setEditModalOpen(false);
      setEditingOp(null);
      setEditError('');
    },
    onError: (err) => setEditError(err.message),
  });

  const [assignTenantToOperation, { loading: assigning }] = useMutation(ASSIGN_TENANT_TO_OPERATION, {
    onCompleted: () => {
      refetch();
      setAssignTenantModalOpen(false);
      setAssigningOp(null);
      setAssignError('');
    },
    onError: (err) => setAssignError(err.message),
  });

  const operations: Operation[] = (data as { adminAllOperations?: { edges?: { node: Operation }[] } })?.adminAllOperations?.edges?.map((e: { node: Operation }) => e.node) || [];

  const filteredOperations = operations.filter(op => {
    if (typeFilter && op.type.toLowerCase() !== typeFilter.toLowerCase()) return false;
    return true;
  });

  const handleDelete = async (id: number) => {
    if (confirm('Tem certeza que deseja excluir esta operacao?')) {
      await deleteOperation({ variables: { id: id.toString() } });
    }
  };

  const openEditModal = (op: Operation) => {
    setEditingOp(op);
    setEditForm({
      name: op.name,
      type: op.type,
      address: op.address || '',
      timezone: op.timezone,
      status: op.status?.toLowerCase() || 'active',
    });
    setEditError('');
    setEditModalOpen(true);
    setMenuOpen(null);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOp) return;
    await updateOperation({
      variables: {
        id: editingOp.id.toString(),
        input: {
          name: editForm.name || undefined,
          type: editForm.type || undefined,
          address: editForm.address || undefined,
          timezone: editForm.timezone || undefined,
          status: editForm.status ? editForm.status.toUpperCase() : undefined,
        },
      },
    });
  };

  const openAssignTenantModal = (op: Operation) => {
    setAssigningOp(op);
    setAssignTenantId(op.tenantId ? op.tenantId.toString() : '');
    setAssignError('');
    setAssignTenantModalOpen(true);
    setMenuOpen(null);
  };

  const handleAssignTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assigningOp || !assignTenantId) return;
    await assignTenantToOperation({
      variables: {
        input: {
          operationId: assigningOp.id,
          tenantId: parseInt(assignTenantId),
        },
      },
    });
  };

  const toggleMenu = useCallback((operationId: number, e: React.MouseEvent<HTMLButtonElement>) => {
    if (menuOpen === operationId) {
      setMenuOpen(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setMenuPos({
      top: rect.bottom + 4,
      right: window.innerWidth - rect.right,
    });
    setMenuOpen(operationId);
  }, [menuOpen]);

  const menuItem = menuOpen !== null ? filteredOperations.find(op => op.id === menuOpen) : null;

  return (
    <AdminLayout breadcrumbs={[{ label: 'Operacoes' }]}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Operacoes</h1>
            <p className="text-gray-500 mt-1">Gerencie as operacoes de rastreamento</p>
          </div>
          <PermissionGuard permission={Permission.OPERATION_CREATE}>
            <Link
              href="/admin/operations/new"
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Nova Operacao
            </Link>
          </PermissionGuard>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar operacoes..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Todos os tipos</option>
            <option value="mining">Mineracao</option>
            <option value="factory">Fabrica</option>
            <option value="distribution">Distribuicao</option>
            <option value="other">Outro</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Todos os status</option>
            <option value="active">Ativo</option>
            <option value="inactive">Inativo</option>
          </select>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <p className="text-red-800">Erro ao carregar operacoes: {error.message}</p>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="bg-white rounded-xl border border-gray-200">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Carregando...</div>
          ) : filteredOperations.length === 0 ? (
            <div className="p-8 text-center">
              <MapPin className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-1">Nenhuma operacao encontrada</h3>
              <p className="text-gray-500">Crie uma nova operacao para comecar</p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Nome</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Tipo</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Status</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Tenant</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Timezone</th>
                      <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Acoes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredOperations.map((operation) => {
                      const status = statusConfig[operation.status?.toLowerCase()] || statusConfig.active;
                      const StatusIcon = status.icon;

                      return (
                        <tr key={operation.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4">
                            <div>
                              <Link href={`/admin/operations/${operation.id}`} className="font-medium text-gray-900 hover:text-blue-600">
                                {operation.name}
                              </Link>
                              <p className="text-sm text-gray-500">{operation.address || 'Sem endereco'}</p>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className="text-gray-600">
                              {typeLabels[operation.type] || operation.type}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                              <StatusIcon className="w-3 h-3" />
                              {status.label}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-gray-600">
                            {operation.tenant?.name || '-'}
                          </td>
                          <td className="px-6 py-4 text-gray-600">{operation.timezone}</td>
                          <td className="px-6 py-4 text-right">
                            <PermissionGuard
                              permissions={[Permission.OPERATION_UPDATE, Permission.OPERATION_DELETE]}
                              hideOnDeny
                            >
                              <button
                                onClick={(e) => toggleMenu(operation.id, e)}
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
                {filteredOperations.map((operation) => {
                  const status = statusConfig[operation.status?.toLowerCase()] || statusConfig.active;
                  const StatusIcon = status.icon;

                  return (
                    <div key={operation.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between">
                        <div className="min-w-0 flex-1">
                          <Link href={`/admin/operations/${operation.id}`} className="font-medium text-gray-900 hover:text-blue-600">
                            {operation.name}
                          </Link>
                          <p className="text-sm text-gray-500 truncate">{operation.address || 'Sem endereco'}</p>
                        </div>
                        <div className="flex items-center gap-2 ml-2 shrink-0">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                            <StatusIcon className="w-3 h-3" />
                            {status.label}
                          </span>
                          <PermissionGuard
                            permissions={[Permission.OPERATION_UPDATE, Permission.OPERATION_DELETE]}
                            hideOnDeny
                          >
                            <button
                              onClick={(e) => toggleMenu(operation.id, e)}
                              className="p-2 hover:bg-gray-100 rounded-lg"
                            >
                              <MoreVertical className="w-4 h-4 text-gray-500" />
                            </button>
                          </PermissionGuard>
                        </div>
                      </div>
                      <div className="flex gap-4 text-sm text-gray-500">
                        <span>{typeLabels[operation.type] || operation.type}</span>
                        <span>{operation.tenant?.name || '-'}</span>
                        <span>{operation.timezone}</span>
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
      {menuItem && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setMenuOpen(null)}
          />
          <div
            className="fixed z-40 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1"
            style={{ top: menuPos.top, right: menuPos.right }}
          >
            <PermissionGuard permission={Permission.OPERATION_UPDATE}>
              <button
                onClick={() => openEditModal(menuItem)}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                <Edit className="w-4 h-4" />
                Editar
              </button>
            </PermissionGuard>

            <PermissionGuard role="super_admin">
              <button
                onClick={() => openAssignTenantModal(menuItem)}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-blue-600 hover:bg-blue-50"
              >
                <Building2 className="w-4 h-4" />
                Atribuir Tenant
              </button>
            </PermissionGuard>

            <PermissionGuard permission={Permission.OPERATION_DELETE}>
              <button
                onClick={() => { handleDelete(menuItem.id); setMenuOpen(null); }}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" />
                Excluir
              </button>
            </PermissionGuard>
          </div>
        </>
      )}
      {/* Edit Operation Modal */}
      {editModalOpen && editingOp && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">Editar Operacao</h2>
              <button
                onClick={() => { setEditModalOpen(false); setEditingOp(null); setEditError(''); }}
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
                <label className="block text-sm font-medium text-gray-700 mb-1">Tipo</label>
                <select
                  value={editForm.type}
                  onChange={(e) => setEditForm({ ...editForm, type: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="MINING">Mineracao</option>
                  <option value="FACTORY">Fabrica</option>
                  <option value="DISTRIBUTION">Distribuicao</option>
                  <option value="OTHER">Outro</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Endereco</label>
                <input
                  type="text"
                  value={editForm.address}
                  onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Timezone</label>
                <input
                  type="text"
                  value={editForm.timezone}
                  onChange={(e) => setEditForm({ ...editForm, timezone: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="active">Ativo</option>
                  <option value="inactive">Inativo</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setEditModalOpen(false); setEditingOp(null); setEditError(''); }}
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

      {/* Assign Tenant Modal */}
      {assignTenantModalOpen && assigningOp && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">Atribuir Tenant</h2>
              <button
                onClick={() => { setAssignTenantModalOpen(false); setAssigningOp(null); setAssignError(''); }}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <p className="text-sm text-gray-600 mb-4">
              Atribuir tenant para a operacao <strong>{assigningOp.name}</strong>
              {assigningOp.tenant && (
                <span> (atual: <strong>{assigningOp.tenant.name}</strong>)</span>
              )}
            </p>

            {assignError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {assignError}
              </div>
            )}

            <form onSubmit={handleAssignTenant} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Tenant</label>
                <select
                  value={assignTenantId}
                  onChange={(e) => setAssignTenantId(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                >
                  <option value="">Selecione um tenant</option>
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setAssignTenantModalOpen(false); setAssigningOp(null); setAssignError(''); }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={assigning || !assignTenantId}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {assigning ? 'Atribuindo...' : 'Atribuir'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
