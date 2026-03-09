'use client';

import { useState, useCallback } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Search,
  MoreVertical,
  Edit,
  Car,
  AlertCircle,
  CheckCircle,
  XCircle,
  Clock,
  ArrowRightLeft,
  CheckSquare,
  Square,
  Power,
  PowerOff
} from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import { PermissionGuard } from '../components/PermissionGuard';
import { GET_VEHICLES, GET_OPERATIONS } from '../graphql/queries';
import { UPDATE_VEHICLE, TRANSFER_VEHICLE } from '../graphql/mutations';
import { Permission } from '../types/rbac';
import type { Vehicle, Operation } from '../types';

const statusConfig: Record<string, { label: string; color: string; icon: typeof CheckCircle }> = {
  active: { label: 'Ativo', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  inactive: { label: 'Inativo', color: 'bg-gray-100 text-gray-700', icon: XCircle },
  maintenance: { label: 'Manutenção', color: 'bg-yellow-100 text-yellow-700', icon: Clock },
};

export default function VehiclesListPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [selectedVehicles, setSelectedVehicles] = useState<Set<number>>(new Set());
  const [menuOpen, setMenuOpen] = useState<number | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number }>({ top: 0, right: 0 });
  const router = useRouter();
  const [bulkActionOpen, setBulkActionOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [targetOperationId, setTargetOperationId] = useState<string>('');

  const { data, loading, error, refetch } = useQuery(GET_VEHICLES, {
    variables: {
      input: {
        filter: {
          search: search || undefined,
          status: statusFilter ? statusFilter.toUpperCase() : undefined,
        },
      },
    },
  });

  const { data: operationsData } = useQuery(GET_OPERATIONS);

  const [updateVehicle] = useMutation(UPDATE_VEHICLE, {
    onCompleted: () => {
      refetch();
      setSelectedVehicles(new Set());
    },
  });

  const [transferVehicle] = useMutation(TRANSFER_VEHICLE, {
    onCompleted: () => {
      refetch();
      setSelectedVehicles(new Set());
      setTransferModalOpen(false);
    },
  });

  const vehicles: Vehicle[] = (data as { vehicles?: { edges?: { node: Vehicle }[] } })?.vehicles?.edges?.map((e: {node: Vehicle}) => e.node) || [];
  const operations: Operation[] = (operationsData as { operations?: Operation[] })?.operations || [];

  const handleSelectAll = () => {
    if (selectedVehicles.size === vehicles.length) {
      setSelectedVehicles(new Set());
    } else {
      setSelectedVehicles(new Set(vehicles.map(v => v.id)));
    }
  };

  const handleSelectVehicle = (id: number) => {
    const newSelected = new Set(selectedVehicles);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedVehicles(newSelected);
  };

  const handleDeactivate = async (id: number) => {
    if (confirm('Tem certeza que deseja desativar este veículo?')) {
      await updateVehicle({ variables: { id: id.toString(), input: { status: 'INACTIVE' } } });
    }
  };

  const handleReactivate = async (id: number) => {
    if (confirm('Deseja reativar este veículo?')) {
      await updateVehicle({ variables: { id: id.toString(), input: { status: 'ACTIVE' } } });
    }
  };

  const handleBulkDeactivate = async () => {
    if (confirm(`Tem certeza que deseja desativar ${selectedVehicles.size} veículos?`)) {
      const promises = Array.from(selectedVehicles).map(id =>
        updateVehicle({ variables: { id: id.toString(), input: { status: 'INACTIVE' } } })
      );
      await Promise.all(promises);
    }
  };

  const handleBulkTransfer = async () => {
    if (!targetOperationId) return;

    const promises = Array.from(selectedVehicles).map(id =>
      transferVehicle({
        variables: {
          input: {
            vehicleId: id.toString(),
            targetOperationId: targetOperationId,
          }
        }
      })
    );
    await Promise.all(promises);
    setTransferModalOpen(false);
    setTargetOperationId('');
  };

  const toggleMenu = useCallback((vehicleId: number, e: React.MouseEvent<HTMLButtonElement>) => {
    if (menuOpen === vehicleId) {
      setMenuOpen(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setMenuPos({
      top: rect.bottom + 4,
      right: window.innerWidth - rect.right,
    });
    setMenuOpen(vehicleId);
  }, [menuOpen]);

  const menuVehicle = menuOpen !== null ? vehicles.find(v => v.id === menuOpen) : null;

  return (
    <AdminLayout breadcrumbs={[{ label: 'Veículos' }]}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Veículos</h1>
            <p className="text-gray-500 mt-1">Gerencie a frota de veículos</p>
          </div>
          <PermissionGuard permission={Permission.VEHICLE_CREATE}>
            <Link
              href="/admin/vehicles/new"
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Novo Veículo
            </Link>
          </PermissionGuard>
        </div>

        {/* Bulk Actions Bar */}
        {selectedVehicles.size > 0 && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-blue-600" />
              <span className="text-blue-900 font-medium">
                {selectedVehicles.size} veículo(s) selecionado(s)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <PermissionGuard permission={Permission.VEHICLE_UPDATE}>
                <button
                  onClick={() => setTransferModalOpen(true)}
                  className="flex items-center gap-2 px-3 py-1.5 bg-white text-blue-700 border border-blue-300 rounded-lg hover:bg-blue-50 text-sm"
                >
                  <ArrowRightLeft className="w-4 h-4" />
                  Transferir
                </button>
              </PermissionGuard>
              <PermissionGuard permission={Permission.VEHICLE_UPDATE}>
                <button
                  onClick={handleBulkDeactivate}
                  className="flex items-center gap-2 px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm"
                >
                  <PowerOff className="w-4 h-4" />
                  Desativar
                </button>
              </PermissionGuard>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Buscar veículos (placa, modelo)..."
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
            <option value="INACTIVE">Inativo</option>
            <option value="MAINTENANCE">Manutenção</option>
          </select>
        </div>

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <p className="text-red-800">Erro ao carregar veículos: {error.message}</p>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="bg-white rounded-xl border border-gray-200">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Carregando...</div>
          ) : vehicles.length === 0 ? (
            <div className="p-8 text-center">
              <Car className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-1">Nenhum veículo encontrado</h3>
              <p className="text-gray-500">Crie um novo veículo para começar</p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-4 py-4 w-10">
                        <button
                          onClick={handleSelectAll}
                          className="flex items-center justify-center"
                        >
                          {selectedVehicles.size === vehicles.length ? (
                            <CheckSquare className="w-5 h-5 text-blue-600" />
                          ) : (
                            <Square className="w-5 h-5 text-gray-400" />
                          )}
                        </button>
                      </th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-4">Placa</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-4">Modelo</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-4">Status</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-4">Operação</th>
                      <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-4">Dispositivo</th>
                      <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-4 py-4">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {vehicles.map((vehicle) => {
                      const status = statusConfig[vehicle.status?.toLowerCase()] || statusConfig.active;
                      const StatusIcon = status.icon;
                      const isSelected = selectedVehicles.has(vehicle.id);

                      return (
                        <tr key={vehicle.id} className={`hover:bg-gray-50 ${isSelected ? 'bg-blue-50' : ''}`}>
                          <td className="px-4 py-4">
                            <button
                              onClick={() => handleSelectVehicle(vehicle.id)}
                              className="flex items-center justify-center"
                            >
                              {isSelected ? (
                                <CheckSquare className="w-5 h-5 text-blue-600" />
                              ) : (
                                <Square className="w-5 h-5 text-gray-400" />
                              )}
                            </button>
                          </td>
                          <td className="px-4 py-4">
                            <Link href={`/admin/vehicles/${vehicle.id}`} className="font-medium text-gray-900 hover:text-blue-600 font-mono">
                              {vehicle.plate}
                            </Link>
                            {vehicle.chassis && (
                              <p className="text-xs text-gray-500 font-mono">{vehicle.chassis}</p>
                            )}
                          </td>
                          <td className="px-4 py-4">
                            <div>
                              <p className="text-gray-900">{vehicle.model || '-'}</p>
                              <p className="text-xs text-gray-500">
                                {vehicle.year} {vehicle.color && `• ${vehicle.color}`}
                              </p>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                              <StatusIcon className="w-3 h-3" />
                              {status.label}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-gray-600">
                            {vehicle.operation?.name || '-'}
                          </td>
                          <td className="px-4 py-4">
                            {vehicle.currentDevice ? (
                              <span className="text-sm font-mono text-gray-600">
                                {vehicle.currentDevice.imei}
                              </span>
                            ) : (
                              <span className="text-sm text-gray-400">-</span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-right">
                            <PermissionGuard
                              permissions={[Permission.VEHICLE_UPDATE, Permission.VEHICLE_DELETE]}
                              hideOnDeny
                            >
                              <button
                                onClick={(e) => toggleMenu(vehicle.id, e)}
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
                {vehicles.map((vehicle) => {
                  const status = statusConfig[vehicle.status?.toLowerCase()] || statusConfig.active;
                  const StatusIcon = status.icon;
                  const isSelected = selectedVehicles.has(vehicle.id);

                  return (
                    <div key={vehicle.id} className={`p-4 space-y-3 ${isSelected ? 'bg-blue-50' : ''}`}>
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <button
                            onClick={() => handleSelectVehicle(vehicle.id)}
                            className="flex items-center justify-center mt-0.5 shrink-0"
                          >
                            {isSelected ? (
                              <CheckSquare className="w-5 h-5 text-blue-600" />
                            ) : (
                              <Square className="w-5 h-5 text-gray-400" />
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <Link href={`/admin/vehicles/${vehicle.id}`} className="font-medium text-gray-900 hover:text-blue-600 font-mono">
                              {vehicle.plate}
                            </Link>
                            {vehicle.chassis && (
                              <p className="text-xs text-gray-500 font-mono truncate">{vehicle.chassis}</p>
                            )}
                            <p className="text-sm text-gray-600">
                              {vehicle.model || '-'} {vehicle.year && `(${vehicle.year})`} {vehicle.color && `• ${vehicle.color}`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 ml-2 shrink-0">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                            <StatusIcon className="w-3 h-3" />
                            {status.label}
                          </span>
                          <PermissionGuard
                            permissions={[Permission.VEHICLE_UPDATE, Permission.VEHICLE_DELETE]}
                            hideOnDeny
                          >
                            <button
                              onClick={(e) => toggleMenu(vehicle.id, e)}
                              className="p-2 hover:bg-gray-100 rounded-lg"
                            >
                              <MoreVertical className="w-4 h-4 text-gray-500" />
                            </button>
                          </PermissionGuard>
                        </div>
                      </div>
                      <div className="flex gap-4 text-sm text-gray-500 ml-8">
                        <span>{vehicle.operation?.name || 'Sem operação'}</span>
                        {vehicle.currentDevice && (
                          <span className="font-mono">{vehicle.currentDevice.imei}</span>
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
      {menuVehicle && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setMenuOpen(null)}
          />
          <div
            className="fixed z-40 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1"
            style={{ top: menuPos.top, right: menuPos.right }}
          >
            <PermissionGuard permission={Permission.VEHICLE_UPDATE}>
              <button
                onClick={() => { setMenuOpen(null); router.push(`/admin/vehicles/${menuVehicle.id}`); }}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
              >
                <Edit className="w-4 h-4" />
                Editar
              </button>
              <button
                onClick={() => {
                  setSelectedVehicles(new Set([menuVehicle.id]));
                  setTransferModalOpen(true);
                  setMenuOpen(null);
                }}
                className="w-full flex items-center gap-2 px-4 py-2 text-sm text-blue-600 hover:bg-blue-50"
              >
                <ArrowRightLeft className="w-4 h-4" />
                Transferir
              </button>
            </PermissionGuard>

            <PermissionGuard permission={Permission.VEHICLE_UPDATE}>
              {menuVehicle.status?.toLowerCase() === 'inactive' ? (
                <button
                  onClick={() => { handleReactivate(menuVehicle.id); setMenuOpen(null); }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-green-600 hover:bg-green-50"
                >
                  <Power className="w-4 h-4" />
                  Reativar
                </button>
              ) : (
                <button
                  onClick={() => { handleDeactivate(menuVehicle.id); setMenuOpen(null); }}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                >
                  <PowerOff className="w-4 h-4" />
                  Desativar
                </button>
              )}
            </PermissionGuard>
          </div>
        </>
      )}

      {/* Transfer Modal */}
      {transferModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-2">Transferir Veículos</h2>
            <p className="text-gray-600 mb-4">
              Transferir {selectedVehicles.size} veículo(s) para outra operação:
            </p>

            <select
              value={targetOperationId}
              onChange={(e) => setTargetOperationId(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 mb-6"
            >
              <option value="">Selecione a operação de destino</option>
              {operations.map((op) => (
                <option key={op.id} value={op.id}>{op.name}</option>
              ))}
            </select>

            <div className="flex justify-end gap-3">
              <button
                onClick={() => {
                  setTransferModalOpen(false);
                  setTargetOperationId('');
                }}
                className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
              >
                Cancelar
              </button>
              <button
                onClick={handleBulkTransfer}
                disabled={!targetOperationId}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                Transferir
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
