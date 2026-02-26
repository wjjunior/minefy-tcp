'use client';

import { Geofence, GeofenceType, GeofenceStatus, GeofenceTriggerOn } from '../../types/geofence';

interface GeofencesMobileCardsProps {
  geofences: Geofence[];
  loading: boolean;
  togglingId: string | null;
  onEdit: (geofence: Geofence) => void;
  onDelete: (geofence: Geofence) => void;
  onToggleStatus: (id: string, currentStatus: GeofenceStatus) => void;
}

const typeLabels: Record<GeofenceType, string> = {
  [GeofenceType.POLYGON]: 'Polígono',
  [GeofenceType.CIRCLE]: 'Círculo',
};

const triggerLabels: Record<GeofenceTriggerOn, string> = {
  [GeofenceTriggerOn.ENTER]: 'Entrada',
  [GeofenceTriggerOn.EXIT]: 'Saída',
  [GeofenceTriggerOn.BOTH]: 'Ambos',
};

export function GeofencesMobileCards({
  geofences,
  loading,
  togglingId,
  onEdit,
  onDelete,
  onToggleStatus,
}: GeofencesMobileCardsProps) {
  if (loading && geofences.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-gray-500">Carregando...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {geofences.map((geofence) => (
        <div
          key={geofence.id}
          className="bg-white rounded-lg shadow-sm border border-gray-200 p-4"
        >
          {/* Header */}
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center">
              <div
                className="w-4 h-4 rounded border-2 flex-shrink-0 mr-3"
                style={{
                  backgroundColor: `${geofence.color}4D`,
                  borderColor: geofence.color,
                }}
              />
              <div>
                <h3 className="text-sm font-medium text-gray-900">
                  {geofence.name}
                </h3>
                <p className="text-xs text-gray-500">ID: {geofence.id}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onEdit(geofence)}
                className="p-2 text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
                title="Editar"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                  />
                </svg>
              </button>
              <button
                onClick={() => onDelete(geofence)}
                className="p-2 text-red-600 hover:bg-red-50 rounded-full transition-colors"
                title="Deletar"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </button>
            </div>
          </div>

          {/* Details */}
          <div className="grid grid-cols-2 gap-3 mb-3">
            <div className="bg-gray-50 rounded px-3 py-2">
              <span className="text-xs text-gray-500 block">Tipo</span>
              <span className="text-sm font-medium text-gray-900">
                {typeLabels[geofence.type]}
              </span>
            </div>
            <div className="bg-gray-50 rounded px-3 py-2">
              <span className="text-xs text-gray-500 block">Trigger</span>
              <span className="text-sm font-medium text-gray-900">
                {triggerLabels[geofence.triggerOn]}
              </span>
            </div>
          </div>

          {/* Status Toggle */}
          <div className="flex items-center justify-between pt-3 border-t border-gray-100">
            <span className="text-sm text-gray-600">Status</span>
            <button
              onClick={() => onToggleStatus(String(geofence.id), geofence.status)}
              disabled={togglingId === String(geofence.id)}
              className={`relative inline-flex h-7 w-12 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 ${
                geofence.status === GeofenceStatus.ACTIVE
                  ? 'bg-blue-600'
                  : 'bg-gray-200'
              }`}
              role="switch"
              aria-checked={geofence.status === GeofenceStatus.ACTIVE}
            >
              <span
                className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  geofence.status === GeofenceStatus.ACTIVE
                    ? 'translate-x-5'
                    : 'translate-x-0'
                }`}
              >
                {togglingId === String(geofence.id) && (
                  <span className="absolute inset-0 flex items-center justify-center">
                    <svg
                      className="animate-spin h-3 w-3 text-gray-600"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                  </span>
                )}
              </span>
            </button>
          </div>
          <div className="mt-2 text-right">
            <span
              className={`text-xs font-medium ${
                geofence.status === GeofenceStatus.ACTIVE
                  ? 'text-green-600'
                  : 'text-gray-500'
              }`}
            >
              {geofence.status === GeofenceStatus.ACTIVE ? 'Ativo' : 'Inativo'}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
