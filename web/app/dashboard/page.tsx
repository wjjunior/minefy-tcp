'use client';

import { useState, useCallback, useEffect } from 'react';
import { MapContainer } from '../components/map/MapContainer';
import { OperationSelector } from '../components/ui/OperationSelector';
import { LayerControl } from '../components/ui/LayerControl';
import { GeofenceList } from '../components/ui/GeofenceList';
import { useGeofences } from '../hooks/useGeofences';

// Mock operations - in production, this would come from an API
const MOCK_OPERATIONS = [
  { id: '1', name: 'Mina Norte - Setor A' },
  { id: '2', name: 'Mina Norte - Setor B' },
  { id: '3', name: 'Mina Sul - Setor C' },
];

/**
 * Dashboard Page Component
 * Main page for viewing geofences on the map
 */
export default function DashboardPage() {
  const [selectedOperationId, setSelectedOperationId] = useState<string | null>(null);
  const [geofencesVisible, setGeofencesVisible] = useState(true);
  
  const { geofences, loading, error, refetch } = useGeofences(selectedOperationId);

  // Auto-refresh when geofences are created/updated
  useEffect(() => {
    if (!selectedOperationId) return;

    // Set up interval for auto-refresh (30 seconds)
    const intervalId = setInterval(() => {
      refetch();
    }, 30000);

    return () => clearInterval(intervalId);
  }, [selectedOperationId, refetch]);

  const handleSelectOperation = useCallback((operationId: string) => {
    setSelectedOperationId(operationId);
  }, []);

  const handleToggleGeofences = useCallback(() => {
    setGeofencesVisible((prev) => !prev);
  }, []);

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white shadow-sm z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h1 className="text-xl font-bold text-gray-900">
              Minefy TCP
            </h1>
            <span className="text-gray-400">|</span>
            <span className="text-sm text-gray-600">
              Visualização de Geocercas
            </span>
          </div>
          
          {error && (
            <div className="text-sm text-red-600 bg-red-50 px-3 py-1 rounded">
              Erro ao carregar geocercas
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Sidebar */}
        <aside className="w-80 bg-gray-50 border-r border-gray-200 p-4 space-y-4 overflow-y-auto">
          {/* Operation Selector */}
          <OperationSelector
            operations={MOCK_OPERATIONS}
            selectedOperationId={selectedOperationId}
            onSelectOperation={handleSelectOperation}
            loading={loading}
          />

          {/* Layer Control */}
          <LayerControl
            geofencesVisible={geofencesVisible}
            onToggleGeofences={handleToggleGeofences}
            geofenceCount={geofences.length}
            loading={loading}
          />

          {/* Geofence List */}
          {selectedOperationId && (
            <GeofenceList
              geofences={geofences}
              loading={loading}
              onRefresh={refetch}
            />
          )}
        </aside>

        {/* Map Container */}
        <main className="flex-1 relative">
          <MapContainer
            geofences={geofences}
            selectedOperationId={selectedOperationId}
            geofencesVisible={geofencesVisible}
          />
          
          {/* Map Legend */}
          <div className="absolute bottom-4 left-4 bg-white rounded-lg shadow-md p-3 text-xs space-y-1 z-[400]">
            <p className="font-semibold text-gray-700">Legenda</p>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-red-500/30 border border-red-600 rounded"></div>
              <span>Geocerca ativa</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-gray-300/50 border border-gray-400 rounded"></div>
              <span>Geocerca inativa</span>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
