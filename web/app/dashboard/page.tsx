'use client';

import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { MapContainer } from '../components/map/MapContainer';
import { OperationSelector } from '../components/ui/OperationSelector';
import { LayerControl } from '../components/ui/LayerControl';
import { GeofenceList } from '../components/ui/GeofenceList';
import { DrawingTools } from '../components/ui/DrawingTools';
import { GeofenceFormModal, GeofenceFormData } from '../components/ui/GeofenceFormModal';
import { useGeofences, useDrawing, useCreateGeofence, DrawnGeometry } from '../hooks';
import { GeofenceTriggerOn, GeofenceType } from '../types/geofence';
import { GET_MY_OPERATIONS, GET_VEHICLES_ON_MAP } from '../lib/graphql';
import { Vehicle, VehicleStatus } from '../types/vehicle';
import { Layer } from 'leaflet';

/** Shape returned by vehiclesOnMap query */
interface VehicleOnMapGQL {
  id: string;
  plate: string;
  model: string | null;
  type: string;
  status: string;
  operationId: string;
  operationName: string | null;
  currentDeviceId: string | null;
  position: {
    latitude: number;
    longitude: number;
    speed: number | null;
    direction: number | null;
    recordedAt: string | null;
  } | null;
}

/** How long ago a telemetry record can be and still count as "online" */
const ONLINE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes

/**
 * Convert backend VehicleOnMap to the frontend Vehicle type expected by map components.
 */
function toFrontendVehicle(v: VehicleOnMapGQL): Vehicle {
  const now = Date.now();
  const lastRecorded = v.position?.recordedAt ? new Date(v.position.recordedAt).getTime() : 0;
  const isRecent = lastRecorded > 0 && now - lastRecorded < ONLINE_THRESHOLD_MS;
  const speed = v.position?.speed ?? 0;

  let status: VehicleStatus = 'unknown';
  if (!v.position || !v.position.latitude || !v.position.longitude) {
    status = 'offline';
  } else if (!isRecent) {
    status = 'offline';
  } else if (speed > 2) {
    status = 'moving';
  } else {
    status = 'idle';
  }

  return {
    id: v.id,
    plate: v.plate,
    model: v.model ?? undefined,
    status,
    operationId: v.operationId,
    operationName: v.operationName ?? undefined,
    lastUpdate: v.position?.recordedAt ?? undefined,
    position: v.position?.latitude && v.position?.longitude
      ? {
          lat: v.position.latitude,
          lng: v.position.longitude,
          heading: v.position.direction ?? undefined,
          speed: v.position.speed ?? undefined,
          timestamp: v.position.recordedAt ?? new Date().toISOString(),
        }
      : undefined,
    telemetry: v.position?.speed != null
      ? {
          speed: v.position.speed,
          heading: v.position.direction ?? 0,
        }
      : undefined,
  };
}

/**
 * Dashboard Page Component
 * Main page for viewing and managing geofences + real-time vehicle map
 */
export default function DashboardPage() {
  const [selectedOperationId, setSelectedOperationId] = useState<string | null>(null);
  const [geofencesVisible, setGeofencesVisible] = useState(true);
  const [vehiclesVisible, setVehiclesVisible] = useState(true);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingGeofenceId, setEditingGeofenceId] = useState<string | null>(null);

  // Fetch operations
  const { data: operationsData, loading: operationsLoading } = useQuery<{ operations: { id: string; name: string }[] }>(GET_MY_OPERATIONS);
  const operations = operationsData?.operations ?? [];

  // Auto-select the first operation when loaded
  useEffect(() => {
    if (!selectedOperationId && operations.length > 0) {
      setSelectedOperationId(operations[0].id);
    }
  }, [operations, selectedOperationId]);

  // Fetch vehicles on map with polling (30s)
  const { data: vehiclesData, loading: vehiclesLoading } = useQuery<{ vehiclesOnMap: VehicleOnMapGQL[] }>(
    GET_VEHICLES_ON_MAP,
    {
      variables: {
        filter: selectedOperationId
          ? { operationIds: [selectedOperationId] }
          : undefined,
      },
      skip: !selectedOperationId,
      pollInterval: 30000,
      fetchPolicy: 'network-only',
    },
  );

  // Convert to frontend Vehicle type
  const vehicles: Vehicle[] = useMemo(() => {
    const raw = vehiclesData?.vehiclesOnMap ?? [];
    return raw.map(toFrontendVehicle);
  }, [vehiclesData]);

  // Vehicle counts for display
  const vehicleCounts = useMemo(() => {
    const online = vehicles.filter((v) => v.status === 'moving' || v.status === 'idle' || v.status === 'online').length;
    const offline = vehicles.filter((v) => v.status === 'offline').length;
    return { total: vehicles.length, online, offline };
  }, [vehicles]);

  const { geofences, loading, error, refetch } = useGeofences(selectedOperationId);
  const {
    isDrawing,
    activeTool,
    drawnGeometry,
    startDrawing,
    stopDrawing,
    setDrawnGeometry,
    drawingLayerRef,
  } = useDrawing();
  const { createGeofence, updateGeofence, deleteGeofence, loading: mutationLoading } = useCreateGeofence();

  // Ref for delete confirmation
  const deleteConfirmRef = useRef<string | null>(null);

  // Auto-refresh geofences when operation changes
  useEffect(() => {
    if (!selectedOperationId) return;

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

  const handleToggleVehicles = useCallback(() => {
    setVehiclesVisible((prev) => !prev);
  }, []);

  // Handle new geofence button click
  const handleNewGeofence = useCallback(() => {
    if (!selectedOperationId) {
      alert('Selecione uma operação primeiro');
      return;
    }
    startDrawing('polygon');
  }, [selectedOperationId, startDrawing]);

  // Handle tool selection
  const handleToolSelect = useCallback((tool: import('../hooks/useDrawing').DrawingTool) => {
    if (tool) {
      startDrawing(tool);
    } else {
      stopDrawing();
    }
  }, [startDrawing, stopDrawing]);

  // Handle geometry drawn
  const handleGeometryDrawn = useCallback((geometry: DrawnGeometry) => {
    setDrawnGeometry(geometry);
    setIsFormModalOpen(true);
    setIsEditMode(false);
  }, [setDrawnGeometry]);

  // Handle form submission
  const handleFormSubmit = useCallback(async (formData: GeofenceFormData) => {
    if (!selectedOperationId || !drawnGeometry) return;

    try {
      const input = {
        operationId: selectedOperationId,
        name: formData.name,
        type: drawnGeometry.type,
        geometry: {
          type: drawnGeometry.type === GeofenceType.POLYGON ? 'Polygon' : 'Point',
          coordinates: drawnGeometry.coordinates,
        },
        color: formData.color,
        triggerOn: formData.triggerOn,
        activeHours: formData.activeHoursEnabled ? {
          days: formData.activeDays,
          startTime: formData.startTime,
          endTime: formData.endTime,
        } : null,
        vehicleIds: formData.specificVehiclesEnabled ? formData.vehicleIds.map(String) : null,
      };

      if (isEditMode && editingGeofenceId) {
        await updateGeofence(editingGeofenceId, input);
      } else {
        await createGeofence(input);
      }

      // Close modal and reset
      setIsFormModalOpen(false);
      setDrawnGeometry(null);
      setIsEditMode(false);
      setEditingGeofenceId(null);

      // Clear drawing layer
      if (drawingLayerRef.current) {
        const layer = drawingLayerRef.current as Layer & { remove?: () => void };
        if (typeof layer.remove === 'function') {
          layer.remove();
        }
        drawingLayerRef.current = null;
      }

      // Refresh geofences list
      refetch();
    } catch (err) {
      console.error('Error saving geofence:', err);
      alert('Erro ao salvar geocerca. Tente novamente.');
    }
  }, [selectedOperationId, drawnGeometry, isEditMode, editingGeofenceId, createGeofence, updateGeofence, setDrawnGeometry, drawingLayerRef, refetch]);

  // Handle form cancel
  const handleFormCancel = useCallback(() => {
    setIsFormModalOpen(false);
    setDrawnGeometry(null);
    setIsEditMode(false);
    setEditingGeofenceId(null);
    stopDrawing();

    // Clear drawing layer
    if (drawingLayerRef.current) {
      const layer = drawingLayerRef.current as Layer & { remove?: () => void };
      if (typeof layer.remove === 'function') {
        layer.remove();
      }
      drawingLayerRef.current = null;
    }
  }, [setDrawnGeometry, stopDrawing, drawingLayerRef]);

  // Handle delete geofence
  const handleDeleteGeofence = useCallback(async (geofenceId: string, geofenceName: string) => {
    if (deleteConfirmRef.current === geofenceId) {
      try {
        await deleteGeofence(geofenceId);
        deleteConfirmRef.current = null;
        refetch();
      } catch (err) {
        console.error('Error deleting geofence:', err);
        alert('Erro ao deletar geocerca. Tente novamente.');
      }
    } else {
      deleteConfirmRef.current = geofenceId;
      const confirmed = confirm(`Tem certeza que deseja deletar a geocerca "${geofenceName}"?`);
      if (confirmed) {
        try {
          await deleteGeofence(geofenceId);
          deleteConfirmRef.current = null;
          refetch();
        } catch (err) {
          console.error('Error deleting geofence:', err);
          alert('Erro ao deletar geocerca. Tente novamente.');
        }
      } else {
        deleteConfirmRef.current = null;
      }
    }
  }, [deleteGeofence, refetch]);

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
              Mapa em Tempo Real
            </span>
          </div>

          {/* Vehicle summary badges */}
          {selectedOperationId && (
            <div className="flex items-center gap-3 text-sm">
              <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full text-xs font-medium">
                {vehicleCounts.online} online
              </span>
              <span className="bg-gray-100 text-gray-600 px-2 py-1 rounded-full text-xs font-medium">
                {vehicleCounts.offline} offline
              </span>
              <span className="text-gray-400">
                {vehicleCounts.total} total
              </span>
              {vehiclesLoading && (
                <div className="w-4 h-4 border-2 border-primary-600 border-t-transparent rounded-full animate-spin"></div>
              )}
            </div>
          )}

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
            operations={operations}
            selectedOperationId={selectedOperationId}
            onSelectOperation={handleSelectOperation}
            loading={operationsLoading}
          />

          {/* Drawing Tools - Only show when operation is selected */}
          {selectedOperationId && (
            <DrawingTools
              activeTool={activeTool}
              isDrawing={isDrawing}
              onToolSelect={handleToolSelect}
              onNewGeofence={handleNewGeofence}
              disabled={!selectedOperationId || mutationLoading}
            />
          )}

          {/* Layer Control */}
          <LayerControl
            geofencesVisible={geofencesVisible}
            onToggleGeofences={handleToggleGeofences}
            geofenceCount={geofences.length}
            loading={loading}
          />

          {/* Vehicle Layer Toggle */}
          {selectedOperationId && (
            <div className="bg-white rounded-lg shadow-md p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <label className="block text-sm font-semibold text-gray-800 uppercase tracking-wide">
                    Veiculos
                  </label>
                  <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
                    {vehicles.length}
                  </span>
                </div>
                <button
                  onClick={handleToggleVehicles}
                  className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    vehiclesVisible ? 'bg-primary-600' : 'bg-gray-200'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      vehiclesVisible ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Vehicle list summary */}
              {vehiclesVisible && vehicles.length > 0 && (
                <div className="mt-3 space-y-1 max-h-48 overflow-y-auto">
                  {vehicles
                    .sort((a, b) => {
                      // online first
                      const statusOrder = { moving: 0, idle: 1, online: 2, alert: 3, offline: 4, unknown: 5 };
                      return (statusOrder[a.status] ?? 5) - (statusOrder[b.status] ?? 5);
                    })
                    .map((v) => (
                      <div key={v.id} className="flex items-center gap-2 text-xs py-1 px-2 rounded hover:bg-gray-50">
                        <span
                          className={`w-2 h-2 rounded-full flex-shrink-0 ${
                            v.status === 'moving'
                              ? 'bg-green-500'
                              : v.status === 'idle' || v.status === 'online'
                              ? 'bg-amber-500'
                              : 'bg-gray-400'
                          }`}
                        />
                        <span className="font-medium text-gray-700 truncate">{v.plate}</span>
                        <span className="text-gray-400 truncate ml-auto">
                          {v.position?.speed != null ? `${Math.round(v.position.speed)} km/h` : '--'}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}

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
            vehicles={vehicles}
            selectedOperationId={selectedOperationId}
            geofencesVisible={geofencesVisible}
            vehiclesVisible={vehiclesVisible}
            // Drawing props
            isDrawing={isDrawing}
            activeDrawingTool={activeTool}
            onGeometryDrawn={handleGeometryDrawn}
            onDrawingStart={() => {}}
            onDrawingStop={stopDrawing}
            drawingLayerRef={drawingLayerRef}
          />

          {/* Map Legend */}
          <div className="absolute bottom-4 left-4 bg-white rounded-lg shadow-md p-3 text-xs space-y-1 z-[400]">
            <p className="font-semibold text-gray-700">Legenda</p>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-green-500 border border-white rounded-full shadow"></div>
              <span>Em movimento</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-amber-500 border border-white rounded-full shadow"></div>
              <span>Parado (motor ligado)</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-gray-400 border border-white rounded-full shadow"></div>
              <span>Offline</span>
            </div>
            <div className="border-t border-gray-200 my-1"></div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-red-500/30 border border-red-600 rounded"></div>
              <span>Geocerca ativa</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 bg-gray-300/50 border border-gray-400 rounded"></div>
              <span>Geocerca inativa</span>
            </div>
          </div>

          {/* Drawing Mode Indicator */}
          {isDrawing && (
            <div className="absolute top-4 right-4 bg-blue-600 text-white px-4 py-2 rounded-lg shadow-md z-[400] animate-pulse">
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
                <span className="text-sm font-medium">
                  Modo Desenho: {activeTool === 'polygon' ? 'Poligono' : activeTool === 'rectangle' ? 'Retangulo' : activeTool === 'circle' ? 'Circulo' : 'Selecione uma ferramenta'}
                </span>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Geofence Form Modal */}
      <GeofenceFormModal
        isOpen={isFormModalOpen}
        onClose={handleFormCancel}
        onSubmit={handleFormSubmit}
        onCancel={handleFormCancel}
        geometry={drawnGeometry}
        availableVehicles={[] /* TODO: fetch vehicles from API when operation is selected */}
        isEditing={isEditMode}
      />
    </div>
  );
}
