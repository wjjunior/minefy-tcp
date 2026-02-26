'use client';

import { Geofence, GeofenceStatus, GeofenceType } from '../../types/geofence';

interface GeofenceListProps {
  geofences: Geofence[];
  loading: boolean;
  onRefresh: () => void;
}

/**
 * Geofence List Component
 * Displays a list of geofences with their status and details
 */
export function GeofenceList({ geofences, loading, onRefresh }: GeofenceListProps) {
  if (loading && geofences.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-md p-4">
        <div className="flex items-center justify-center h-32">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
        </div>
      </div>
    );
  }

  if (geofences.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-md p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-gray-800 text-sm uppercase tracking-wide">
            Geocercas
          </h3>
          <button
            onClick={onRefresh}
            disabled={loading}
            className="text-xs text-primary-600 hover:text-primary-800 disabled:text-gray-400"
          >
            {loading ? 'Atualizando...' : 'Atualizar'}
          </button>
        </div>
        <p className="text-sm text-gray-500 text-center py-4">
          Nenhuma geocerca cadastrada
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-md p-4 max-h-96 overflow-y-auto">
      <div className="flex items-center justify-between mb-3 sticky top-0 bg-white pb-2 border-b">
        <h3 className="font-semibold text-gray-800 text-sm uppercase tracking-wide">
          Geocercas ({geofences.length})
        </h3>
        <button
          onClick={onRefresh}
          disabled={loading}
          className="text-xs text-primary-600 hover:text-primary-800 disabled:text-gray-400 flex items-center gap-1"
        >
          <svg 
            className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} 
            fill="none" 
            viewBox="0 0 24 24" 
            stroke="currentColor"
          >
            <path 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              strokeWidth={2} 
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" 
            />
          </svg>
          {loading ? 'Atualizando...' : 'Atualizar'}
        </button>
      </div>

      <div className="space-y-2">
        {geofences.map((geofence) => (
          <GeofenceListItem key={geofence.id} geofence={geofence} />
        ))}
      </div>
    </div>
  );
}

function GeofenceListItem({ geofence }: { geofence: Geofence }) {
  const typeLabel = geofence.type === GeofenceType.POLYGON ? 'Polígono' : 'Círculo';
  const statusColor = geofence.status === GeofenceStatus.ACTIVE 
    ? 'bg-green-100 text-green-800' 
    : 'bg-gray-100 text-gray-800';

  return (
    <div className="flex items-center gap-3 p-2 hover:bg-gray-50 rounded transition">
      {/* Color indicator */}
      <div 
        className="w-4 h-4 rounded border-2 flex-shrink-0"
        style={{ 
          backgroundColor: `${geofence.color}4D`, // 30% opacity in hex
          borderColor: geofence.color 
        }}
      />
      
      {/* Info */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 truncate">
          {geofence.name}
        </p>
        <p className="text-xs text-gray-500">
          {typeLabel}
        </p>
      </div>
      
      {/* Status */}
      <span className={`text-xs px-2 py-1 rounded-full ${statusColor}`}>
        {geofence.status === GeofenceStatus.ACTIVE ? 'Ativa' : 'Inativa'}
      </span>
    </div>
  );
}
