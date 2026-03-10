'use client';

import { useState, useCallback } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  MoreVertical,
  Cpu,
  Power,
  PowerOff,
  AlertCircle,
  CheckCircle,
  XCircle,
  Car,
  Activity,
  Clock,
  Link as LinkIcon,
  Eye,
} from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import { PermissionGuard } from '../components/PermissionGuard';
import { GET_DEVICES, GET_ADMIN_VEHICLES } from '../graphql/queries';
import { ACTIVATE_DEVICE, DEACTIVATE_DEVICE, ADMIN_ASSIGN_DEVICE_TO_VEHICLE } from '../graphql/mutations';
import { Permission } from '../types/rbac';
import toast from 'react-hot-toast';
import type { Device, Vehicle } from '../types';

const statusConfig = {
  active: { label: 'Ativo', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  pending: { label: 'Pendente', color: 'bg-yellow-100 text-yellow-700', icon: AlertCircle },
  suspended: { label: 'Suspenso', color: 'bg-red-100 text-red-700', icon: XCircle },
  decommissioned: { label: 'Desativado', color: 'bg-gray-100 text-gray-700', icon: XCircle },
};

const ONLINE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

function getLastActivity(device: Device): string | null {
  // Prefer latestTelemetry.recordedAt as the most accurate last activity
  if (device.latestTelemetry?.recordedAt) return device.latestTelemetry.recordedAt;
  if (device.lastSeen) return device.lastSeen;
  return null;
}

function isDeviceOnline(device: Device): boolean {
  const lastActivity = getLastActivity(device);
  if (!lastActivity) return false;
  const diff = Date.now() - new Date(lastActivity).getTime();
  return diff <= ONLINE_THRESHOLD_MS;
}

function formatLastSeen(device: Device): string {
  const lastActivity = getLastActivity(device);
  if (!lastActivity) return 'Nunca';
  const date = new Date(lastActivity);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'Agora';
  if (diffMin < 60) return `${diffMin}min atras`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h atras`;
  return date.toLocaleString('pt-BR');
}

export default function DevicesListPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState<number | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number }>({ top: 0, right: 0 });
  const [activateModalOpen, setActivateModalOpen] = useState(false);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');

  const { data, loading, error, refetch } = useQuery(GET_DEVICES, {
    variables: {
      filter: {
        search: search || undefined,
        registrationStatus: statusFilter ? statusFilter.toUpperCase() : undefined,
      },
    },
  });

  // Fetch vehicles for the activate/assign modals
  const { data: vehiclesData } = useQuery(GET_ADMIN_VEHICLES, {
    variables: { pagination: { page: 1, limit: 100 } },
    skip: !activateModalOpen && !assignModalOpen,
  });

  const [activateDevice, { loading: activating }] = useMutation(ACTIVATE_DEVICE, {
    onCompleted: () => {
      toast.success('Dispositivo aprovado e vinculado ao veiculo com sucesso');
      refetch();
      setActivateModalOpen(false);
      setSelectedDevice(null);
      setSelectedVehicleId('');
    },
    onError: (err) => {
      toast.error(err.message || 'Erro ao aprovar dispositivo');
    },
  });

  const [deactivateDevice] = useMutation(DEACTIVATE_DEVICE, {
    onCompleted: () => {
      toast.success('Dispositivo desativado com sucesso');
      refetch();
    },
    onError: (err) => {
      toast.error(err.message || 'Erro ao desativar dispositivo');
    },
  });

  const [assignDeviceToVehicle, { loading: assigning }] = useMutation(ADMIN_ASSIGN_DEVICE_TO_VEHICLE, {
    onCompleted: () => {
      toast.success('Veiculo vinculado com sucesso');
      refetch();
      setAssignModalOpen(false);
      setSelectedDevice(null);
      setSelectedVehicleId('');
    },
    onError: (err) => {
      toast.error(err.message || 'Erro ao vincular veiculo');
    },
  });

  const devices: Device[] = (data as { devices?: Device[] })?.devices || [];
  const vehicles: Vehicle[] = (vehiclesData as { adminAllVehicles?: { edges?: { node: Vehicle }[] } })?.adminAllVehicles?.edges?.map(
    (e: { node: Vehicle }) => e.node
  ) || [];

  const toggleMenu = useCallback((deviceId: number, e: React.MouseEvent<HTMLButtonElement>) => {
    if (menuOpen === deviceId) {
      setMenuOpen(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setMenuPos({
      top: rect.bottom + 4,
      right: window.innerWidth - rect.right,
    });
    setMenuOpen(deviceId);
  }, [menuOpen]);

  const openActivateModal = (device: Device) => {
    setSelectedDevice(device);
    setSelectedVehicleId('');
    setActivateModalOpen(true);
    setMenuOpen(null);
  };

  const openAssignModal = (device: Device) => {
    setSelectedDevice(device);
    setSelectedVehicleId('');
    setAssignModalOpen(true);
    setMenuOpen(null);
  };

  const handleActivate = async () => {
    if (!selectedDevice || !selectedVehicleId) return;
    await activateDevice({
      variables: {
        input: {
          deviceId: selectedDevice.id.toString(),
          vehicleId: selectedVehicleId,
        },
      },
    });
  };

  const handleDeactivate = async (device: Device) => {
    if (confirm('Tem certeza que deseja desativar este dispositivo?')) {
      await deactivateDevice({
        variables: { id: device.id.toString() },
      });
    }
    setMenuOpen(null);
  };

  const handleAssignVehicle = async () => {
    if (!selectedDevice) return;
    await assignDeviceToVehicle({
      variables: {
        input: {
          deviceId: selectedDevice.id.toString(),
          vehicleId: selectedVehicleId || null,
        },
      },
    });
  };

  // Count stats
  const pendingCount = devices.filter(d => d.registrationStatus?.toLowerCase() === 'pending').length;
  const onlineCount = devices.filter(d => isDeviceOnline(d)).length;

  const menuDevice = menuOpen !== null ? devices.find(d => d.id === menuOpen) : null;

  return (
    <AdminLayout breadcrumbs={[{ label: 'Dispositivos' }]}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Dispositivos</h1>
            <p className="text-gray-500 mt-1">
              {devices.length} dispositivos &middot; {onlineCount} online
              {pendingCount > 0 && (
                <span className="ml-2 text-yellow-600 font-medium">
                  &middot; {pendingCount} pendente{pendingCount > 1 ? 's' : ''}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar por IMEI..."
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
            <option value="ACTIVE">Ativo</option>
            <option value="PENDING">Pendente</option>
            <option value="SUSPENDED">Suspenso</option>
            <option value="DECOMMISSIONED">Desativado</option>
          </select>
        </div>

        {/* Pending devices banner */}
        {pendingCount > 0 && !statusFilter && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-yellow-600" />
              <p className="text-yellow-800">
                <strong>{pendingCount}</strong> dispositivo{pendingCount > 1 ? 's' : ''} aguardando aprovacao.
                Vincule-os a um veiculo para ativa-los e comecar a receber telemetria.
              </p>
            </div>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <p className="text-red-800">Erro ao carregar dispositivos: {error.message}</p>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="bg-white rounded-xl border border-gray-200">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Carregando...</div>
          ) : devices.length === 0 ? (
            <div className="p-8 text-center">
              <Cpu className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-1">Nenhum dispositivo encontrado</h3>
              <p className="text-gray-500">Dispositivos aparecem aqui automaticamente quando se conectam ao servidor TCP.</p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">IMEI</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Versao</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Status</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Conexao</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Tenant</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Veiculo</th>
                      <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Acoes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {devices.map((device) => {
                      const regStatus = (device.registrationStatus || 'pending').toLowerCase();
                      const status = statusConfig[regStatus as keyof typeof statusConfig] || statusConfig.pending;
                      const StatusIcon = status.icon;
                      const online = isDeviceOnline(device);

                      return (
                        <tr key={device.id} className={`hover:bg-gray-50 ${regStatus === 'pending' ? 'bg-yellow-50/30' : ''}`}>
                          <td className="px-6 py-4">
                            <div>
                              <Link href={`/admin/devices/${device.id}`} className="font-medium text-gray-900 hover:text-blue-600 font-mono">
                                {device.imei}
                              </Link>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div>
                              <p className="text-gray-900 text-sm">HW: {device.hwVersion ?? '-'}</p>
                              <p className="text-xs text-gray-500">FW: {device.fwVersion ?? '-'}</p>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color} w-fit`}>
                              <StatusIcon className="w-3 h-3" />
                              {status.label}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex flex-col gap-1">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs w-fit ${
                                online ? 'bg-green-50 text-green-600' : 'bg-gray-50 text-gray-500'
                              }`}>
                                {online ? (
                                  <><Activity className="w-3 h-3" /> Online</>
                                ) : (
                                  <><Clock className="w-3 h-3" /> Offline</>
                                )}
                              </span>
                              <span className="text-xs text-gray-400">
                                {formatLastSeen(device)}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-gray-600 text-sm">
                            {device.tenant?.name || <span className="text-gray-400">-</span>}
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
                          <td className="px-6 py-4 text-right">
                            {/* Quick approve button for pending devices */}
                            {regStatus === 'pending' && (
                              <PermissionGuard permission={Permission.DEVICE_ACTIVATE} hideOnDeny>
                                <button
                                  onClick={() => openActivateModal(device)}
                                  className="mr-2 inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                                >
                                  <CheckCircle className="w-3 h-3" />
                                  Aprovar
                                </button>
                              </PermissionGuard>
                            )}

                            <PermissionGuard
                              permission={Permission.DEVICE_READ}
                              hideOnDeny
                            >
                              <button
                                onClick={(e) => toggleMenu(device.id, e)}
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
                {devices.map((device) => {
                  const regStatus = (device.registrationStatus || 'pending').toLowerCase();
                  const status = statusConfig[regStatus as keyof typeof statusConfig] || statusConfig.pending;
                  const StatusIcon = status.icon;
                  const online = isDeviceOnline(device);

                  return (
                    <div key={device.id} className={`p-4 space-y-3 ${regStatus === 'pending' ? 'bg-yellow-50/30' : ''}`}>
                      <div className="flex items-start justify-between">
                        <div className="min-w-0 flex-1">
                          <Link href={`/admin/devices/${device.id}`} className="font-medium text-gray-900 hover:text-blue-600 font-mono">
                            {device.imei}
                          </Link>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                              <StatusIcon className="w-3 h-3" />
                              {status.label}
                            </span>
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${
                              online ? 'bg-green-50 text-green-600' : 'bg-gray-50 text-gray-500'
                            }`}>
                              {online ? (
                                <><Activity className="w-3 h-3" /> Online</>
                              ) : (
                                <><Clock className="w-3 h-3" /> Offline</>
                              )}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 ml-2 shrink-0">
                          {regStatus === 'pending' && (
                            <PermissionGuard permission={Permission.DEVICE_ACTIVATE} hideOnDeny>
                              <button
                                onClick={() => openActivateModal(device)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                              >
                                <CheckCircle className="w-3 h-3" />
                                Aprovar
                              </button>
                            </PermissionGuard>
                          )}
                          <PermissionGuard
                            permissions={[Permission.DEVICE_UPDATE, Permission.DEVICE_DELETE]}
                            hideOnDeny
                          >
                            <button
                              onClick={(e) => toggleMenu(device.id, e)}
                              className="p-2 hover:bg-gray-100 rounded-lg"
                            >
                              <MoreVertical className="w-4 h-4 text-gray-500" />
                            </button>
                          </PermissionGuard>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-500">
                        <span>{formatLastSeen(device)}</span>
                        {device.tenant?.name && <span>{device.tenant.name}</span>}
                        {device.vehicle && (
                          <span className="flex items-center gap-1">
                            <Car className="w-3 h-3" />
                            {device.vehicle.plate}
                          </span>
                        )}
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
      {menuDevice && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setMenuOpen(null)}
          />
          <div
            className="fixed z-40 w-52 bg-white rounded-lg shadow-lg border border-gray-200 py-1"
            style={{ top: menuPos.top, right: menuPos.right }}
          >
            <button
              onClick={() => { setMenuOpen(null); router.push(`/admin/devices/${menuDevice.id}`); }}
              className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
            >
              <Eye className="w-4 h-4" />
              Detalhes
            </button>

            {(menuDevice.registrationStatus || 'pending').toLowerCase() !== 'active' && (
              <PermissionGuard permission={Permission.DEVICE_ACTIVATE}>
                <button
                  onClick={() => openActivateModal(menuDevice)}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-green-600 hover:bg-green-50"
                >
                  <Power className="w-4 h-4" />
                  Ativar
                </button>
              </PermissionGuard>
            )}

            <PermissionGuard permission={Permission.DEVICE_UPDATE}>
              <button
                onClick={() => openAssignModal(menuDevice)}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-blue-600 hover:bg-blue-50"
              >
                <LinkIcon className="w-4 h-4" />
                Vincular Veiculo
              </button>
            </PermissionGuard>

            {menuDevice.registrationStatus?.toLowerCase() === 'active' && (
              <PermissionGuard permission={Permission.DEVICE_SUSPEND}>
                <button
                  onClick={() => handleDeactivate(menuDevice)}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-yellow-600 hover:bg-yellow-50"
                >
                  <PowerOff className="w-4 h-4" />
                  Desativar
                </button>
              </PermissionGuard>
            )}

          </div>
        </>
      )}

      {/* Activate/Approve Modal */}
      {activateModalOpen && selectedDevice && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-2">Aprovar Dispositivo</h2>
            <p className="text-gray-600 mb-4">
              Aprovar o dispositivo <span className="font-mono font-medium">{selectedDevice.imei}</span> e vincula-lo a um veiculo.
            </p>

            <div className="bg-gray-50 rounded-lg p-3 mb-4 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-gray-500">Status atual:</span>
                <span className="font-medium capitalize">{selectedDevice.registrationStatus}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Primeira conexao:</span>
                <span>{selectedDevice.firstSeen ? new Date(selectedDevice.firstSeen).toLocaleString('pt-BR') : 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Ultima conexao:</span>
                <span>{selectedDevice.lastSeen ? new Date(selectedDevice.lastSeen).toLocaleString('pt-BR') : 'N/A'}</span>
              </div>
            </div>

            <div className="mb-4">
              <label htmlFor="activateVehicleSelect" className="block text-sm font-medium text-gray-700 mb-1">
                Veiculo <span className="text-red-500">*</span>
              </label>
              <select
                id="activateVehicleSelect"
                value={selectedVehicleId}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-gray-900 bg-white"
              >
                <option value="">Selecione um veiculo...</option>
                {vehicles.filter((v) => !v.currentDeviceId).map((v) => (
                  <option key={v.id} value={v.id.toString()} className="text-gray-900">
                    {v.plate} {v.model ? `- ${v.model}` : ''}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-400 mt-1">
                O dispositivo sera ativado e vinculado ao veiculo selecionado.
              </p>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setActivateModalOpen(false);
                  setSelectedDevice(null);
                  setSelectedVehicleId('');
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={handleActivate}
                disabled={activating || !selectedVehicleId}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                {activating ? 'Ativando...' : 'Aprovar e Ativar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign Vehicle Modal */}
      {assignModalOpen && selectedDevice && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-2">Vincular Veiculo</h2>
            <p className="text-gray-600 mb-4">
              Vincular o dispositivo <span className="font-mono font-medium">{selectedDevice.imei}</span> a um veiculo.
            </p>

            {selectedDevice.vehicle && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 text-sm">
                <p className="text-blue-800">
                  Atualmente vinculado ao veiculo <strong>{selectedDevice.vehicle.plate}</strong>.
                </p>
              </div>
            )}

            <div className="mb-6">
              <label htmlFor="vehicleSelect" className="block text-sm font-medium text-gray-700 mb-1">
                Veiculo
              </label>
              <select
                id="vehicleSelect"
                value={selectedVehicleId}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Sem veiculo (desvincular)</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id.toString()}>
                    {v.plate} {v.model ? `- ${v.model}` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setAssignModalOpen(false);
                  setSelectedDevice(null);
                  setSelectedVehicleId('');
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={handleAssignVehicle}
                disabled={assigning}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {assigning ? 'Vinculando...' : 'Salvar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
