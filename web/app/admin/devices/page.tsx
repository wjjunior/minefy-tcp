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
  Cpu,
  Power,
  PowerOff,
  AlertCircle,
  CheckCircle,
  XCircle,
  Car,
  Activity
} from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import { PermissionGuard } from '../components/PermissionGuard';
import { GET_DEVICES } from '../graphql/queries';
import { DELETE_DEVICE, ACTIVATE_DEVICE, DEACTIVATE_DEVICE } from '../graphql/mutations';
import { Permission } from '../types/rbac';
import type { Device } from '../types';

const statusConfig = {
  active: { label: 'Ativo', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  pending: { label: 'Pendente', color: 'bg-yellow-100 text-yellow-700', icon: AlertCircle },
  suspended: { label: 'Suspenso', color: 'bg-red-100 text-red-700', icon: XCircle },
};

export default function DevicesListPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [activeFilter, setActiveFilter] = useState<string>('');
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState<number | null>(null);
  const [activateModalOpen, setActivateModalOpen] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);

  const { data, loading, error, refetch } = useQuery(GET_DEVICES, {
    variables: {
      filter: {
        search: search || undefined,
        registrationStatus: statusFilter || undefined,
        isActive: activeFilter === '' ? undefined : activeFilter === 'true',
      },
    },
  });

  const [deleteDevice] = useMutation(DELETE_DEVICE, {
    onCompleted: () => refetch(),
  });

  const [activateDevice] = useMutation(ACTIVATE_DEVICE, {
    onCompleted: () => {
      refetch();
      setActivateModalOpen(false);
      setSelectedDevice(null);
    },
  });

  const [deactivateDevice] = useMutation(DEACTIVATE_DEVICE, {
    onCompleted: () => refetch(),
  });

  const devices: Device[] = (data as { devices?: Device[] })?.devices || [];

  const handleDelete = async (id: number) => {
    if (confirm('Tem certeza que deseja excluir este dispositivo?')) {
      await deleteDevice({ variables: { id: id.toString() } });
    }
  };

  const openActivateModal = (device: Device) => {
    setSelectedDevice(device);
    setActivateModalOpen(true);
    setMenuOpen(null);
  };

  const handleActivate = async () => {
    if (!selectedDevice) return;
    await activateDevice({ variables: { id: selectedDevice.id.toString() } });
  };

  const handleDeactivate = async (device: Device) => {
    if (confirm('Tem certeza que deseja desativar este dispositivo?')) {
      await deactivateDevice({
        variables: { id: device.id.toString() },
      });
    }
    setMenuOpen(null);
  };

  return (
    <AdminLayout breadcrumbs={[{ label: 'Dispositivos' }]}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dispositivos</h1>
            <p className="text-gray-500 mt-1">Gerencie os dispositivos GPS</p>
          </div>
          <PermissionGuard permission={Permission.DEVICE_CREATE}>
            <Link
              href="/admin/devices/new"
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Novo Dispositivo
            </Link>
          </PermissionGuard>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar dispositivos (IMEI, serial)..."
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
            <option value="active">Registrado</option>
            <option value="pending">Pendente</option>
            <option value="suspended">Suspenso</option>
          </select>
          <select
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="">Todos</option>
            <option value="true">Ativo</option>
            <option value="false">Inativo</option>
          </select>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <p className="text-red-800">Erro ao carregar dispositivos: {error.message}</p>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Carregando...</div>
          ) : devices.length === 0 ? (
            <div className="p-8 text-center">
              <Cpu className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-1">Nenhum dispositivo encontrado</h3>
              <p className="text-gray-500">Crie um novo dispositivo para começar</p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">IMEI</th>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Versão</th>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Status</th>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Tenant</th>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Veículo</th>
                  <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Última Conexão</th>
                  <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {devices.map((device) => {
                  const status = statusConfig[device.registrationStatus as keyof typeof statusConfig] || statusConfig.pending;
                  const StatusIcon = status.icon;
                  
                  return (
                    <tr key={device.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div>
                          <Link href={`/admin/devices/${device.id}`} className="font-medium text-gray-900 hover:text-blue-600 font-mono">
                            {device.imei}
                          </Link>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div>
                          <p className="text-gray-900">HW: {device.hwVersion ?? '-'}</p>
                          <p className="text-xs text-gray-500">FW: {device.fwVersion ?? '-'}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-col gap-1">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color} w-fit`}>
                            <StatusIcon className="w-3 h-3" />
                            {status.label}
                          </span>
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs w-fit ${
                            device.isActive ? 'bg-green-50 text-green-600' : 'bg-gray-50 text-gray-500'
                          }`}>
                            {device.isActive ? (
                              <><Power className="w-3 h-3" /> Online</>
                            ) : (
                              <><PowerOff className="w-3 h-3" /> Offline</>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-gray-600">
                        {device.tenant?.name || '-'}
                      </td>
                      <td className="px-6 py-4">
                        {device.vehicle ? (
                          <div className="flex items-center gap-1">
                            <Car className="w-4 h-4 text-gray-400" />
                            <span className="text-sm text-gray-700">{device.vehicle.plate}</span>
                          </div>
                        ) : (
                          <span className="text-sm text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-gray-600">
                        {device.lastSeen ? (
                          <div className="flex items-center gap-1">
                            <Activity className="w-4 h-4 text-green-500" />
                            {new Date(device.lastSeen).toLocaleString('pt-BR')}
                          </div>
                        ) : (
                          <span className="text-gray-400">Nunca</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="relative inline-block">
                          <PermissionGuard 
                            permissions={[Permission.DEVICE_UPDATE, Permission.DEVICE_DELETE]}
                            hideOnDeny
                          >
                            <button
                              onClick={() => setMenuOpen(menuOpen === device.id ? null : device.id)}
                              className="p-2 hover:bg-gray-100 rounded-lg"
                            >
                              <MoreVertical className="w-4 h-4 text-gray-500" />
                            </button>
                          </PermissionGuard>
                          
                          {menuOpen === device.id && (
                            <>
                              <div 
                                className="fixed inset-0 z-10"
                                onClick={() => setMenuOpen(null)}
                              />
                              <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-20 py-1">
                                <PermissionGuard permission={Permission.DEVICE_UPDATE}>
                                  <button
                                    onClick={() => { setMenuOpen(null); router.push(`/admin/devices/${device.id}`); }}
                                    className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                                  >
                                    <Edit className="w-4 h-4" />
                                    Editar
                                  </button>
                                </PermissionGuard>
                                
                                {device.registrationStatus !== 'active' && (
                                  <PermissionGuard permission={Permission.DEVICE_ACTIVATE}>
                                    <button
                                      onClick={() => openActivateModal(device)}
                                      className="w-full flex items-center gap-2 px-4 py-2 text-sm text-green-600 hover:bg-green-50"
                                    >
                                      <Power className="w-4 h-4" />
                                      Ativar
                                    </button>
                                  </PermissionGuard>
                                )}
                                
                                {device.isActive && (
                                  <PermissionGuard permission={Permission.DEVICE_SUSPEND}>
                                    <button
                                      onClick={() => handleDeactivate(device)}
                                      className="w-full flex items-center gap-2 px-4 py-2 text-sm text-yellow-600 hover:bg-yellow-50"
                                    >
                                      <PowerOff className="w-4 h-4" />
                                      Desativar
                                    </button>
                                  </PermissionGuard>
                                )}
                                
                                <PermissionGuard permission={Permission.DEVICE_DELETE}>
                                  <button
                                    onClick={() => { handleDelete(device.id); setMenuOpen(null); }}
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

      {/* Activate Modal */}
      {activateModalOpen && selectedDevice && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-2">Ativar Dispositivo</h2>
            <p className="text-gray-600 mb-4">
              Tem certeza que deseja ativar o dispositivo <span className="font-mono font-medium">{selectedDevice.imei}</span>?
            </p>
            <p className="text-sm text-gray-500 mb-6">
              O dispositivo sera marcado como ativo e com status de registro ACTIVE.
            </p>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setActivateModalOpen(false);
                  setSelectedDevice(null);
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={handleActivate}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
              >
                Ativar
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
