'use client';

import { Geofence, GeofenceType, GeofenceStatus, GeofenceTriggerOn } from '../../types/geofence';

interface GeofencesTableProps {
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

export function GeofencesTable({
  geofences,
  loading,
  togglingId,
  onEdit,
  onDelete,
  onToggleStatus,
}: GeofencesTableProps) {
  if (loading && geofences.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="p-8 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-3 text-gray-500">Carregando geocercas...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Nome
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Tipo
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Trigger
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Status
              </th>
              <th
                scope="col"
                className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider"
              >
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {geofences.map((geofence) => (
              <tr
                key={geofence.id}
                className="hover:bg-gray-50 transition-colors"
              >
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center">
                    <div
                      className="w-4 h-4 rounded border-2 flex-shrink-0 mr-3"
                      style={{
                        backgroundColor: `${geofence.color}4D`,
                        borderColor: geofence.color,
                      }}
                    />
                    <div>
                      <div className="text-sm font-medium text-gray-900">
                        {geofence.name}
                      </div>
                      <div className="text-xs text-gray-500">
                        ID: {geofence.id}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    {typeLabels[geofence.type]}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className="text-sm text-gray-700">
                    {triggerLabels[geofence.triggerOn]}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <button
                    onClick={() => onToggleStatus(String(geofence.id), geofence.status)}
                    disabled={togglingId === String(geofence.id)}
                    className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                      geofence.status === GeofenceStatus.ACTIVE
                        ? 'bg-blue-600'
                        : 'bg-gray-200'
                    }`}
                    role="switch"
                    aria-checked={geofence.status === GeofenceStatus.ACTIVE}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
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
                  <span
                    className={`ml-2 text-xs font-medium ${
                      geofence.status === GeofenceStatus.ACTIVE
                        ? 'text-green-600'
                        : 'text-gray-500'
                    }`}
                  >
                    {geofence.status === GeofenceStatus.ACTIVE ? 'Ativo' : 'Inativo'}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => onEdit(geofence)}
                      className="text-blue-600 hover:text-blue-900 p-1 rounded hover:bg-blue-50 transition-colors"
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
                      className="text-red-600 hover:text-red-900 p-1 rounded hover:bg-red-50 transition-colors"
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
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
