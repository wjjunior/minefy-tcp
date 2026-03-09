'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
  Clock
} from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import { PermissionGuard } from '../components/PermissionGuard';
import { GET_ADMIN_OPERATIONS } from '../graphql/queries';
import { ADMIN_DELETE_OPERATION } from '../graphql/mutations';
import { Permission } from '../types/rbac';
import type { Operation } from '../types';

const statusConfig: Record<string, { label: string; color: string; icon: typeof CheckCircle }> = {
  active: { label: 'Ativo', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  ACTIVE: { label: 'Ativo', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  inactive: { label: 'Inativo', color: 'bg-gray-100 text-gray-700', icon: XCircle },
  INACTIVE: { label: 'Inativo', color: 'bg-gray-100 text-gray-700', icon: XCircle },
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
  const router = useRouter();

  const { data, loading, error, refetch } = useQuery(GET_ADMIN_OPERATIONS, {
    variables: {
      filter: {
        search: search || undefined,
        status: statusFilter ? statusFilter.toUpperCase() : undefined,
      },
      pagination: { page: 1, limit: 50 },
    },
  });

  const [deleteOperation] = useMutation(ADMIN_DELETE_OPERATION, {
    onCompleted: () => refetch(),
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

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Carregando...</div>
          ) : filteredOperations.length === 0 ? (
            <div className="p-8 text-center">
              <MapPin className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-1">Nenhuma operacao encontrada</h3>
              <p className="text-gray-500">Crie uma nova operacao para comecar</p>
            </div>
          ) : (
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
                  const status = statusConfig[operation.status] || statusConfig.active;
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
                        <div className="relative inline-block">
                          <PermissionGuard
                            permissions={[Permission.OPERATION_UPDATE, Permission.OPERATION_DELETE]}
                            hideOnDeny
                          >
                            <button
                              onClick={() => setMenuOpen(menuOpen === operation.id ? null : operation.id)}
                              className="p-2 hover:bg-gray-100 rounded-lg"
                            >
                              <MoreVertical className="w-4 h-4 text-gray-500" />
                            </button>
                          </PermissionGuard>

                          {menuOpen === operation.id && (
                            <>
                              <div
                                className="fixed inset-0 z-10"
                                onClick={() => setMenuOpen(null)}
                              />
                              <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-20 py-1">
                                <PermissionGuard permission={Permission.OPERATION_UPDATE}>
                                  <button
                                    onClick={() => { setMenuOpen(null); router.push(`/admin/operations/${operation.id}`); }}
                                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                                  >
                                    <Edit className="w-4 h-4" />
                                    Editar
                                  </button>
                                </PermissionGuard>

                                <PermissionGuard role="super_admin">
                                  <button
                                    onClick={() => setMenuOpen(null)}
                                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-blue-600 hover:bg-blue-50"
                                  >
                                    <Building2 className="w-4 h-4" />
                                    Atribuir Tenant
                                  </button>
                                </PermissionGuard>

                                <PermissionGuard permission={Permission.OPERATION_DELETE}>
                                  <button
                                    onClick={() => { handleDelete(operation.id); setMenuOpen(null); }}
                                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                    Excluir
                                  </button>
                                </PermissionGuard>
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
    </AdminLayout>
  );
}
