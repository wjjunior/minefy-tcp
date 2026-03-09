'use client';

import { useParams } from 'next/navigation';
import { useQuery, useMutation } from '@apollo/client/react';
import {
  ArrowLeft,
  Cpu,
  AlertCircle,
  CheckCircle,
  XCircle,
  Activity,
  Clock,
  Car,
  Power,
  PowerOff,
  Link as LinkIcon,
  Loader2,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { AdminLayout } from '../../components/AdminLayout';
import { PermissionGuard } from '../../components/PermissionGuard';
import { GET_DEVICE, GET_VEHICLES } from '../../graphql/queries';
import { ACTIVATE_DEVICE, DEACTIVATE_DEVICE, ADMIN_ASSIGN_DEVICE_TO_VEHICLE } from '../../graphql/mutations';
import { Permission, UserRole } from '../../types/rbac';
import { useAuth } from '../../context/AuthContext';
import type { Vehicle } from '../../types';

const statusConfig: Record<string, { label: string; color: string; icon: typeof CheckCircle }> = {
  active: { label: 'Ativo', color: 'bg-green-100 text-green-700', icon: CheckCircle },
  pending: { label: 'Pendente', color: 'bg-yellow-100 text-yellow-700', icon: AlertCircle },
  suspended: { label: 'Suspenso', color: 'bg-red-100 text-red-700', icon: XCircle },
  decommissioned: { label: 'Desativado', color: 'bg-gray-100 text-gray-700', icon: XCircle },
};

const ONLINE_THRESHOLD_MS = 5 * 60 * 1000;

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return 'N/A';
  return new Date(dateStr).toLocaleString('pt-BR');
}

interface TelemetryData {
  id: string;
  recordedAt: string;
  receivedAt?: string;
  latitude?: number;
  longitude?: number;
  satellites?: number;
  gpsValid?: boolean;
  speed?: number;
  direction?: number;
  elevation?: number;
  hdop?: number;
  fuelLevel?: number;
  coolantTemp?: number;
  engineRpm?: number;
  fuelUsed?: number;
  mileage?: number;
  ecoAccel?: number;
  ecoBrake?: number;
  ecoCornering?: number;
  geofenceId?: number;
  cycleStartAt?: string;
  queueTimeSecs?: number;
  loadingTimeSecs?: number;
  cycleEndAt?: string;
}

interface DeviceData {
  device: {
    id: number;
    imei: string;
    hwVersion?: number;
    fwVersion?: number;
    isActive: boolean;
    registrationStatus: string;
    tenantId?: number;
    tenant?: { id: number; name: string };
    vehicle?: { id: number; plate: string; model?: string };
    latestTelemetry?: TelemetryData;
    firstSeen?: string;
    lastSeen?: string;
    createdAt: string;
    updatedAt: string;
  };
}

export default function DeviceDetailPage() {
  const params = useParams();
  const deviceId = params.id as string;

  const { user } = useAuth();
  const isSuperAdmin = user?.role === UserRole.SUPER_ADMIN;
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [telemetryExpanded, setTelemetryExpanded] = useState(false);

  const { data, loading, error, refetch } = useQuery<DeviceData>(GET_DEVICE, {
    variables: { id: deviceId },
  });

  const { data: vehiclesData } = useQuery(GET_VEHICLES, {
    variables: { input: { filter: { status: 'ACTIVE' }, pagination: { first: 100 } } },
    skip: !assignModalOpen,
  });

  const [activateDevice, { loading: activating }] = useMutation(ACTIVATE_DEVICE, {
    onCompleted: () => refetch(),
  });

  const [deactivateDevice, { loading: deactivating }] = useMutation(DEACTIVATE_DEVICE, {
    onCompleted: () => refetch(),
  });

  const [assignDeviceToVehicle, { loading: assigning }] = useMutation(ADMIN_ASSIGN_DEVICE_TO_VEHICLE, {
    onCompleted: () => {
      refetch();
      setAssignModalOpen(false);
      setSelectedVehicleId('');
    },
  });

  const vehicles: Vehicle[] = (vehiclesData as { vehicles?: { edges?: { node: Vehicle }[] } })?.vehicles?.edges?.map(
    (e: { node: Vehicle }) => e.node
  ) || [];

  if (loading) {
    return (
      <AdminLayout breadcrumbs={[{ label: 'Dispositivos', href: '/admin/devices' }, { label: 'Detalhes' }]}>
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        </div>
      </AdminLayout>
    );
  }

  if (error || !data?.device) {
    return (
      <AdminLayout breadcrumbs={[{ label: 'Dispositivos', href: '/admin/devices' }, { label: 'Detalhes' }]}>
        <div className="max-w-2xl mx-auto">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-red-600" />
            <p className="text-red-800">Dispositivo nao encontrado.</p>
          </div>
          <Link href="/admin/devices" className="inline-flex items-center gap-2 mt-4 text-blue-600 hover:text-blue-700">
            <ArrowLeft className="w-4 h-4" />
            Voltar para dispositivos
          </Link>
        </div>
      </AdminLayout>
    );
  }

  const device = data.device;
  const regStatus = (device.registrationStatus || 'pending').toLowerCase();
  const status = statusConfig[regStatus] || statusConfig.pending;
  const StatusIcon = status.icon;

  const lastActivity = device.latestTelemetry?.recordedAt || device.lastSeen;
  const online = lastActivity ? (Date.now() - new Date(lastActivity).getTime()) <= ONLINE_THRESHOLD_MS : false;

  const handleActivate = async () => {
    await activateDevice({ variables: { id: device.id.toString() } });
  };

  const handleDeactivate = async () => {
    if (confirm('Tem certeza que deseja desativar este dispositivo?')) {
      await deactivateDevice({ variables: { id: device.id.toString() } });
    }
  };

  const handleAssignVehicle = async () => {
    await assignDeviceToVehicle({
      variables: {
        input: {
          deviceId: device.id.toString(),
          vehicleId: selectedVehicleId || null,
        },
      },
    });
  };

  return (
    <AdminLayout breadcrumbs={[{ label: 'Dispositivos', href: '/admin/devices' }, { label: device.imei }]}>
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Link href="/admin/devices" className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <ArrowLeft className="w-5 h-5 text-gray-600" />
          </Link>
          <div className="flex-1">
            <div className="flex items-center gap-3">
              <Cpu className="w-6 h-6 text-gray-400" />
              <h1 className="text-2xl font-bold text-gray-900 font-mono">{device.imei}</h1>
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                <StatusIcon className="w-3 h-3" />
                {status.label}
              </span>
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs ${
                online ? 'bg-green-50 text-green-600' : 'bg-gray-50 text-gray-500'
              }`}>
                {online ? <><Activity className="w-3 h-3" /> Online</> : <><Clock className="w-3 h-3" /> Offline</>}
              </span>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap gap-3">
          {regStatus !== 'active' && (
            <PermissionGuard permission={Permission.DEVICE_ACTIVATE}>
              <button
                onClick={handleActivate}
                disabled={activating}
                className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm"
              >
                <Power className="w-4 h-4" />
                {activating ? 'Ativando...' : 'Ativar'}
              </button>
            </PermissionGuard>
          )}

          {regStatus === 'active' && (
            <PermissionGuard permission={Permission.DEVICE_SUSPEND}>
              <button
                onClick={handleDeactivate}
                disabled={deactivating}
                className="inline-flex items-center gap-2 px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-50 text-sm"
              >
                <PowerOff className="w-4 h-4" />
                {deactivating ? 'Desativando...' : 'Desativar'}
              </button>
            </PermissionGuard>
          )}

          <PermissionGuard permission={Permission.DEVICE_UPDATE}>
            <button
              onClick={() => { setSelectedVehicleId(''); setAssignModalOpen(true); }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
            >
              <LinkIcon className="w-4 h-4" />
              Vincular Veiculo
            </button>
          </PermissionGuard>
        </div>

        {/* Info Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Device Info */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Informacoes do Dispositivo</h2>
            <dl className="space-y-3">
              <div className="flex justify-between">
                <dt className="text-sm text-gray-500">IMEI</dt>
                <dd className="text-sm font-mono font-medium text-gray-900">{device.imei}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-sm text-gray-500">Hardware</dt>
                <dd className="text-sm text-gray-900">{device.hwVersion ?? '-'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-sm text-gray-500">Firmware</dt>
                <dd className="text-sm text-gray-900">{device.fwVersion ?? '-'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-sm text-gray-500">Tenant</dt>
                <dd className="text-sm text-gray-900">{device.tenant?.name || '-'}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-sm text-gray-500">Criado em</dt>
                <dd className="text-sm text-gray-900">{formatDate(device.createdAt)}</dd>
              </div>
            </dl>
          </div>

          {/* Connection Info */}
          <div className="bg-white rounded-xl border border-gray-200 p-6">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Conexao</h2>
            <dl className="space-y-3">
              <div className="flex justify-between">
                <dt className="text-sm text-gray-500">Status</dt>
                <dd className={`text-sm font-medium ${online ? 'text-green-600' : 'text-gray-500'}`}>
                  {online ? 'Online' : 'Offline'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-sm text-gray-500">Ultima atividade</dt>
                <dd className="text-sm text-gray-900">{formatDate(lastActivity)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-sm text-gray-500">Primeira conexao</dt>
                <dd className="text-sm text-gray-900">{formatDate(device.firstSeen)}</dd>
              </div>
              {device.latestTelemetry && (
                <>
                  <div className="flex justify-between">
                    <dt className="text-sm text-gray-500">Velocidade</dt>
                    <dd className="text-sm text-gray-900">
                      {device.latestTelemetry.speed != null ? `${device.latestTelemetry.speed} km/h` : '-'}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-sm text-gray-500">Posicao</dt>
                    <dd className="text-sm text-gray-900 font-mono text-xs">
                      {device.latestTelemetry.latitude != null && device.latestTelemetry.longitude != null
                        ? `${device.latestTelemetry.latitude.toFixed(6)}, ${device.latestTelemetry.longitude.toFixed(6)}`
                        : '-'}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </div>
        </div>

        {/* Vehicle */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Veiculo Vinculado</h2>
          {device.vehicle ? (
            <div className="flex items-center gap-3">
              <Car className="w-5 h-5 text-gray-400" />
              <div>
                <p className="font-medium text-gray-900 font-mono">{device.vehicle.plate}</p>
                {device.vehicle.model && <p className="text-sm text-gray-500">{device.vehicle.model}</p>}
              </div>
            </div>
          ) : (
            <p className="text-gray-500 text-sm">Nenhum veiculo vinculado.</p>
          )}
        </div>

        {/* Raw Telemetry Debug — Super Admin only */}
        {isSuperAdmin && device.latestTelemetry && (
          <div className="bg-gray-900 rounded-xl border border-gray-700 p-6">
            <button
              onClick={() => setTelemetryExpanded(!telemetryExpanded)}
              className="flex items-center justify-between w-full text-left"
            >
              <h2 className="text-lg font-semibold text-green-400 font-mono">
                Ultimo Registro de Telemetria (Debug)
              </h2>
              <span className="text-gray-400 text-sm">
                {telemetryExpanded ? '▼ Recolher' : '▶ Expandir'}
              </span>
            </button>
            {telemetryExpanded && (
              <pre className="mt-4 text-sm text-green-300 font-mono overflow-x-auto whitespace-pre-wrap break-words">
                {JSON.stringify(device.latestTelemetry, null, 2)}
              </pre>
            )}
          </div>
        )}
      </div>

      {/* Assign Vehicle Modal */}
      {assignModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h2 className="text-xl font-bold text-gray-900 mb-2">Vincular Veiculo</h2>
            <p className="text-gray-600 mb-4">
              Vincular o dispositivo <span className="font-mono font-medium">{device.imei}</span> a um veiculo.
            </p>

            {device.vehicle && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4 text-sm">
                <p className="text-blue-800">
                  Atualmente vinculado ao veiculo <strong>{device.vehicle.plate}</strong>.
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
                onClick={() => { setAssignModalOpen(false); setSelectedVehicleId(''); }}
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
