'use client';

import { useState } from 'react';
import { useQuery, useMutation } from '@apollo/client/react';
import { MapPin, Pencil, AlertTriangle, X, AlertCircle } from 'lucide-react';
import { AdminLayout } from '../components/AdminLayout';
import { GET_OPERATIONS, GET_OPERATION_GEOFENCES, GET_GEOFENCE_TYPES } from '../graphql/queries';
import { UPDATE_OPERATION_GEOFENCE } from '../graphql/mutations';
import type { OperationGeofence, Operation } from '../types';

const statusConfig: Record<string, { label: string; color: string }> = {
  pending: { label: 'Pendente', color: 'bg-yellow-100 text-yellow-800' },
  active: { label: 'Ativa', color: 'bg-green-100 text-green-800' },
  inactive: { label: 'Inativa', color: 'bg-gray-100 text-gray-800' },
};

export default function OperationGeofencesPage() {
  const [selectedOperationId, setSelectedOperationId] = useState<string>('');
  const [editingGeofence, setEditingGeofence] = useState<OperationGeofence | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState('');
  const [editError, setEditError] = useState('');

  // Queries
  const { data: opsData } = useQuery(GET_OPERATIONS);
  const { data: geofencesData, loading, error, refetch } = useQuery(GET_OPERATION_GEOFENCES, {
    variables: { operationId: selectedOperationId },
    skip: !selectedOperationId,
  });
  const { data: typesData } = useQuery(GET_GEOFENCE_TYPES, {
    variables: { operationId: selectedOperationId },
    skip: !selectedOperationId,
  });

  // Mutation
  const [updateGeofence, { loading: updating }] = useMutation(UPDATE_OPERATION_GEOFENCE, {
    onCompleted: () => {
      setEditingGeofence(null);
      setEditError('');
      refetch();
    },
    onError: (err) => setEditError(err.message),
  });

  const operations: Operation[] = (opsData as { operations?: Operation[] })?.operations || [];
  const geofences: OperationGeofence[] = (geofencesData as { operationGeofences?: OperationGeofence[] })?.operationGeofences ?? [];
  const existingTypes: string[] = (typesData as { geofenceTypes?: string[] })?.geofenceTypes ?? [];
  const allTypes = [...new Set(['Carga', 'Descarga', ...existingTypes])];
  const pendingCount = geofences.filter((g) => g.status === 'pending').length;

  const openEdit = (geofence: OperationGeofence) => {
    setEditingGeofence(geofence);
    setEditName(geofence.name ?? '');
    setEditType(geofence.type ?? '');
    setEditError('');
  };

  const handleSave = () => {
    if (!editingGeofence || !editName.trim() || !editType.trim()) return;
    updateGeofence({
      variables: {
        id: editingGeofence.id.toString(),
        input: { name: editName.trim(), type: editType.trim() },
      },
    });
  };

  return (
    <AdminLayout breadcrumbs={[{ label: 'Geofences' }]}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Geofences</h1>
            <p className="text-gray-500 mt-1">Gerencie os geofences das operacoes</p>
          </div>
        </div>

        {/* Operation Selector */}
        <div className="flex flex-col sm:flex-row gap-4">
          <select
            value={selectedOperationId}
            onChange={(e) => setSelectedOperationId(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:max-w-md w-full"
          >
            <option value="">Selecione uma operacao</option>
            {operations.map((op) => (
              <option key={op.id} value={op.id}>
                {op.name}
              </option>
            ))}
          </select>
        </div>

        {/* Pending Banner */}
        {selectedOperationId && pendingCount > 0 && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-yellow-600" />
              <p className="text-yellow-800 font-medium">
                {pendingCount} geofence{pendingCount !== 1 ? 's' : ''} pendente{pendingCount !== 1 ? 's' : ''} de configuracao
              </p>
            </div>
          </div>
        )}

        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <p className="text-red-800">Erro ao carregar geofences: {error.message}</p>
            </div>
          </div>
        )}

        {/* Content */}
        {!selectedOperationId ? (
          <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
            <MapPin className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-1">Selecione uma operacao</h3>
            <p className="text-gray-500">Escolha uma operacao acima para visualizar os geofences</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200">
            {loading ? (
              <div className="p-8 text-center text-gray-500">Carregando...</div>
            ) : geofences.length === 0 ? (
              <div className="p-8 text-center">
                <MapPin className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-1">Nenhum geofence encontrado</h3>
                <p className="text-gray-500">Esta operacao ainda nao possui geofences registrados</p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Device ID</th>
                        <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Nome</th>
                        <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Tipo</th>
                        <th className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Status</th>
                        <th className="text-right text-xs font-semibold text-gray-500 uppercase tracking-wider px-6 py-4">Acoes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200">
                      {geofences.map((geofence) => {
                        const status = statusConfig[geofence.status] || statusConfig.pending;

                        return (
                          <tr key={geofence.id} className="hover:bg-gray-50">
                            <td className="px-6 py-4">
                              <span className="font-mono text-gray-900">{geofence.deviceGeofenceId}</span>
                            </td>
                            <td className="px-6 py-4">
                              <span className="text-gray-900">{geofence.name || '-'}</span>
                            </td>
                            <td className="px-6 py-4">
                              <span className="text-gray-600">{geofence.type || '-'}</span>
                            </td>
                            <td className="px-6 py-4">
                              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                                {status.label}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right">
                              <button
                                onClick={() => openEdit(geofence)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              >
                                <Pencil className="w-4 h-4" />
                                {geofence.status === 'pending' ? 'Configurar' : 'Editar'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="lg:hidden divide-y divide-gray-200">
                  {geofences.map((geofence) => {
                    const status = statusConfig[geofence.status] || statusConfig.pending;

                    return (
                      <div key={geofence.id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between">
                          <div className="min-w-0 flex-1">
                            <p className="font-mono text-gray-900">
                              Device: {geofence.deviceGeofenceId}
                            </p>
                            <p className="text-sm text-gray-600 mt-1">
                              {geofence.name || 'Sem nome'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 ml-2 shrink-0">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${status.color}`}>
                              {status.label}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-gray-500">
                            Tipo: {geofence.type || '-'}
                          </span>
                          <button
                            onClick={() => openEdit(geofence)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                            {geofence.status === 'pending' ? 'Configurar' : 'Editar'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Edit Modal */}
      {editingGeofence && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-gray-900">
                {editingGeofence.status === 'pending' ? 'Configurar Geofence' : 'Editar Geofence'}
              </h2>
              <button
                onClick={() => { setEditingGeofence(null); setEditError(''); }}
                className="p-1 hover:bg-gray-100 rounded"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <p className="text-sm text-gray-500 mb-4">
              Device Geofence ID: <span className="font-mono">{editingGeofence.deviceGeofenceId}</span>
            </p>

            {editError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {editError}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Nome <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Ex: Ponto de Carga 01"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tipo <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={editType}
                  onChange={(e) => setEditType(e.target.value)}
                  list="geofence-types"
                  placeholder="Ex: Carga, Descarga"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  required
                />
                <datalist id="geofence-types">
                  {allTypes.map((t) => (
                    <option key={t} value={t} />
                  ))}
                </datalist>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setEditingGeofence(null); setEditError(''); }}
                  className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleSave}
                  disabled={updating || !editName.trim() || !editType.trim()}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {updating ? 'Salvando...' : 'Salvar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
