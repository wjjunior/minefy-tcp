'use client';

import { useState } from 'react';
import { useParams } from 'next/navigation';
import { useQuery, useMutation } from '@apollo/client/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  Users,
  MapPin,
  Cpu,
  FileText,
  Edit,
  CheckCircle,
  Clock,
  XCircle,
  X,
  MoreVertical,
  Power,
  Trash2
} from 'lucide-react';
import { AdminLayout } from '../../components/AdminLayout';
import { PermissionGuard } from '../../components/PermissionGuard';
import { GET_TENANT } from '../../graphql/queries';
import { UPDATE_TENANT, DELETE_TENANT, SUSPEND_TENANT, CANCEL_TENANT, ACTIVATE_TENANT } from '../../graphql/mutations';
import { Permission } from '../../types/rbac';
import type { Tenant } from '../../types';

const statusConfig = {
  active: { label: 'Ativo', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  suspended: { label: 'Suspenso', color: 'bg-yellow-100 text-yellow-700', icon: Clock },
  cancelled: { label: 'Cancelado', color: 'bg-red-100 text-red-700', icon: XCircle },
  trial: { label: 'Trial', color: 'bg-blue-100 text-blue-700', icon: Clock },
};

interface InfoCardProps {
  title: string;
  value: string | number;
  icon: React.ReactNode;
}

function InfoCard({ title, value, icon }: InfoCardProps) {
  return (
    <div className="bg-gray-50 rounded-lg p-4">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-white rounded-lg shadow-sm">
          {icon}
        </div>
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="text-lg font-semibold text-gray-900">{value}</p>
        </div>
      </div>
    </div>
  );
}

export default function TenantDetailsPage() {
  const params = useParams();
  const router = useRouter();
  const tenantId = params.id as string;
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', email: '', phone: '' });
  const [editError, setEditError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  const { data, loading, error, refetch } = useQuery(GET_TENANT, {
    variables: { id: tenantId },
  });

  const [updateTenant, { loading: updating }] = useMutation(UPDATE_TENANT, {
    onCompleted: () => {
      refetch();
      setEditModalOpen(false);
      setEditError('');
    },
    onError: (err) => {
      setEditError(err.message);
    },
  });

  const [deleteTenant] = useMutation(DELETE_TENANT, {
    onCompleted: () => router.push('/admin/tenants'),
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

  const tenant: Tenant | undefined = (data as { tenant?: Tenant })?.tenant;

  const handleDelete = async () => {
    if (confirm('Tem certeza que deseja excluir este tenant?')) {
      await deleteTenant({ variables: { id: tenantId } });
    }
  };

  const handleSuspend = async () => {
    if (confirm('Tem certeza que deseja suspender este tenant?')) {
      await suspendTenant({ variables: { id: tenantId } });
    }
    setMenuOpen(false);
  };

  const handleCancel = async () => {
    if (confirm('Tem certeza que deseja cancelar este tenant?')) {
      await cancelTenant({ variables: { id: tenantId } });
    }
    setMenuOpen(false);
  };

  const handleActivate = async () => {
    if (confirm('Tem certeza que deseja reativar este tenant?')) {
      await activateTenant({ variables: { id: tenantId } });
    }
    setMenuOpen(false);
  };

  const openEditModal = () => {
    if (!tenant) return;
    setEditForm({
      name: tenant.name,
      email: tenant.email || '',
      phone: tenant.phone || '',
    });
    setEditError('');
    setEditModalOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateTenant({
      variables: {
        id: tenantId,
        input: {
          name: editForm.name || undefined,
          email: editForm.email || undefined,
          phone: editForm.phone || undefined,
        },
      },
    });
  };

  if (loading) {
    return (
      <AdminLayout breadcrumbs={[
        { label: 'Tenants', href: '/admin/tenants' },
        { label: 'Carregando...' }
      ]}>
        <div className="flex items-center justify-center h-64">
          <div className="text-gray-500">Carregando...</div>
        </div>
      </AdminLayout>
    );
  }

  if (error || !tenant) {
    return (
      <AdminLayout breadcrumbs={[
        { label: 'Tenants', href: '/admin/tenants' },
        { label: 'Erro' }
      ]}>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-red-800">Erro ao carregar tenant: {error?.message || 'Tenant não encontrado'}</p>
        </div>
      </AdminLayout>
    );
  }

  const tenantStatus = tenant.status?.toLowerCase() as keyof typeof statusConfig;
  const status = statusConfig[tenantStatus] || statusConfig.active;
  const StatusIcon = status.icon;

  return (
    <AdminLayout breadcrumbs={[
      { label: 'Tenants', href: '/admin/tenants' },
      { label: tenant.name }
    ]}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link 
              href="/admin/tenants"
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-600" />
            </Link>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-gray-900">{tenant.name}</h1>
                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                  <StatusIcon className="w-3 h-3" />
                  {status.label}
                </span>
              </div>
              <p className="text-gray-500">{tenant.cnpj} • {tenant.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <PermissionGuard permission={Permission.TENANT_UPDATE}>
              <button
                onClick={openEditModal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                <Edit className="w-4 h-4" />
                Editar
              </button>
            </PermissionGuard>

            <PermissionGuard
              permissions={[Permission.TENANT_UPDATE, Permission.TENANT_DELETE]}
              hideOnDeny
            >
              <div className="relative">
                <button
                  onClick={() => setMenuOpen(!menuOpen)}
                  className="p-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <MoreVertical className="w-4 h-4 text-gray-500" />
                </button>

                {menuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-20 py-1">
                      {tenant.status?.toLowerCase() === 'active' && (
                        <button
                          onClick={handleSuspend}
                          className="w-full flex items-center gap-2 px-4 py-2 text-sm text-yellow-600 hover:bg-yellow-50"
                        >
                          <Power className="w-4 h-4" />
                          Suspender
                        </button>
                      )}

                      {tenant.status?.toLowerCase() !== 'active' && (
                        <button
                          onClick={handleActivate}
                          className="w-full flex items-center gap-2 px-4 py-2 text-sm text-green-600 hover:bg-green-50"
                        >
                          <CheckCircle className="w-4 h-4" />
                          Ativar
                        </button>
                      )}

                      {tenant.status?.toLowerCase() !== 'cancelled' && (
                        <button
                          onClick={handleCancel}
                          className="w-full flex items-center gap-2 px-4 py-2 text-sm text-orange-600 hover:bg-orange-50"
                        >
                          <XCircle className="w-4 h-4" />
                          Cancelar
                        </button>
                      )}

                      <PermissionGuard permission={Permission.TENANT_DELETE}>
                        <button
                          onClick={() => { handleDelete(); setMenuOpen(false); }}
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
            </PermissionGuard>
          </div>
        </div>

        {/* Info Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <InfoCard
            title="Usuários"
            value={tenant.users?.length || 0}
            icon={<Users className="w-5 h-5 text-blue-600" />}
          />
          <InfoCard
            title="Operações"
            value={tenant.operations?.length || 0}
            icon={<MapPin className="w-5 h-5 text-green-600" />}
          />
          <InfoCard
            title="Contratos"
            value={tenant.contracts?.length || 0}
            icon={<FileText className="w-5 h-5 text-purple-600" />}
          />
          <InfoCard
            title="Dispositivos"
            value={tenant.devices?.length || 0}
            icon={<Cpu className="w-5 h-5 text-orange-600" />}
          />
        </div>

        {/* Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Users Section */}
          <div className="bg-white rounded-xl border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900">Usuários</h2>
              <PermissionGuard permission={Permission.USER_CREATE}>
                <Link 
                  href="/admin/users/invite"
                  className="text-sm text-blue-600 hover:text-blue-700"
                >
                  + Adicionar
                </Link>
              </PermissionGuard>
            </div>
            <div className="divide-y divide-gray-100">
              {tenant.users?.slice(0, 5).map((user) => (
                <div key={user.id} className="px-6 py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{user.name}</p>
                    <p className="text-sm text-gray-500">{user.email}</p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    user.status?.toLowerCase() === 'active' ? 'bg-green-100 text-green-700' :
                    user.status?.toLowerCase() === 'inactive' ? 'bg-gray-100 text-gray-700' :
                    'bg-blue-100 text-blue-700'
                  }`}>
                    {user.role}
                  </span>
                </div>
              ))}
              {(!tenant.users || tenant.users.length === 0) && (
                <div className="px-6 py-8 text-center text-gray-500">
                  Nenhum usuário cadastrado
                </div>
              )}
              {tenant.users && tenant.users.length > 5 && (
                <div className="px-6 py-3 text-center">
                  <Link href="/admin/users" className="text-sm text-blue-600 hover:text-blue-700">
                    Ver todos ({tenant.users.length})
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Operations Section */}
          <div className="bg-white rounded-xl border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900">Operações</h2>
              <PermissionGuard permission={Permission.OPERATION_CREATE}>
                <Link 
                  href="/admin/operations/new"
                  className="text-sm text-blue-600 hover:text-blue-700"
                >
                  + Adicionar
                </Link>
              </PermissionGuard>
            </div>
            <div className="divide-y divide-gray-100">
              {tenant.operations?.slice(0, 5).map((operation) => (
                <div key={operation.id} className="px-6 py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{operation.name}</p>
                    <p className="text-sm text-gray-500">{operation.type}</p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    operation.status?.toLowerCase() === 'active' ? 'bg-green-100 text-green-700' :
                    'bg-gray-100 text-gray-700'
                  }`}>
                    {operation.status}
                  </span>
                </div>
              ))}
              {(!tenant.operations || tenant.operations.length === 0) && (
                <div className="px-6 py-8 text-center text-gray-500">
                  Nenhuma operação cadastrada
                </div>
              )}
              {tenant.operations && tenant.operations.length > 5 && (
                <div className="px-6 py-3 text-center">
                  <Link href="/admin/operations" className="text-sm text-blue-600 hover:text-blue-700">
                    Ver todas ({tenant.operations.length})
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Contracts Section */}
          <div className="bg-white rounded-xl border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-900">Contratos</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {tenant.contracts?.map((contract) => (
                <div key={contract.id} className="px-6 py-3">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-gray-900">Contrato #{contract.id}</span>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      contract.status?.toLowerCase() === 'active' ? 'bg-green-100 text-green-700' :
                      contract.status?.toLowerCase() === 'expired' ? 'bg-red-100 text-red-700' :
                      'bg-yellow-100 text-yellow-700'
                    }`}>
                      {contract.status}
                    </span>
                  </div>
                  <p className="text-sm text-gray-500">
                    {contract.maxDevices} dispositivos • Início: {contract.startDate ? new Date(contract.startDate).toLocaleDateString('pt-BR') : 'N/A'}
                  </p>
                </div>
              ))}
              {(!tenant.contracts || tenant.contracts.length === 0) && (
                <div className="px-6 py-8 text-center text-gray-500">
                  Nenhum contrato cadastrado
                </div>
              )}
            </div>
          </div>

          {/* Devices Section */}
          <div className="bg-white rounded-xl border border-gray-200">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900">Dispositivos</h2>
              <PermissionGuard permission={Permission.DEVICE_CREATE}>
                <Link 
                  href="/admin/devices/new"
                  className="text-sm text-blue-600 hover:text-blue-700"
                >
                  + Adicionar
                </Link>
              </PermissionGuard>
            </div>
            <div className="divide-y divide-gray-100">
              {tenant.devices?.slice(0, 5).map((device) => (
                <div key={device.id} className="px-6 py-3 flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900 font-mono">{device.imei}</p>
                    <p className="text-sm text-gray-500">{device.registrationStatus}</p>
                  </div>
                  <span className={`px-2 py-1 rounded text-xs font-medium ${
                    device.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                  }`}>
                    {device.isActive ? 'Ativo' : 'Inativo'}
                  </span>
                </div>
              ))}
              {(!tenant.devices || tenant.devices.length === 0) && (
                <div className="px-6 py-8 text-center text-gray-500">
                  Nenhum dispositivo cadastrado
                </div>
              )}
              {tenant.devices && tenant.devices.length > 5 && (
                <div className="px-6 py-3 text-center">
                  <Link href="/admin/devices" className="text-sm text-blue-600 hover:text-blue-700">
                    Ver todos ({tenant.devices.length})
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Tenant Modal */}
      {editModalOpen && tenant && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">Editar Tenant</h2>
              <button
                onClick={() => { setEditModalOpen(false); setEditError(''); }}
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
                  onClick={() => { setEditModalOpen(false); setEditError(''); }}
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
