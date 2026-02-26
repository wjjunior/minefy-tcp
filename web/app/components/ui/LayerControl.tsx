'use client';

interface LayerControlProps {
  geofencesVisible: boolean;
  onToggleGeofences: () => void;
  geofenceCount: number;
  loading: boolean;
}

/**
 * Layer Control Panel Component
 * Allows users to toggle visibility of map layers
 */
export function LayerControl({
  geofencesVisible,
  onToggleGeofences,
  geofenceCount,
  loading,
}: LayerControlProps) {
  return (
    <div className="bg-white rounded-lg shadow-md p-4 space-y-3">
      <h3 className="font-semibold text-gray-800 text-sm uppercase tracking-wide">
        Camadas
      </h3>
      
      <div className="space-y-2">
        {/* Geofences Toggle */}
        <label className="flex items-center space-x-3 cursor-pointer hover:bg-gray-50 p-2 rounded transition">
          <input
            type="checkbox"
            checked={geofencesVisible}
            onChange={onToggleGeofences}
            className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
            disabled={loading}
          />
          <div className="flex-1">
            <span className="text-sm font-medium text-gray-700">
              Geocercas
            </span>
            <span className="ml-2 text-xs text-gray-500">
              ({geofenceCount})
            </span>
          </div>
          {loading && (
            <div className="w-4 h-4 border-2 border-primary-600 border-t-transparent rounded-full animate-spin"></div>
          )}
        </label>

        {/* Info text */}
        {geofenceCount > 50 && (
          <p className="text-xs text-amber-600 bg-amber-50 p-2 rounded">
            ⚠️ Mostrando 50 de {geofenceCount} geocercas para melhor performance
          </p>
        )}
      </div>
    </div>
  );
}
