'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { MapContainer } from '../components/map/MapContainer';
import { OperationSelector } from '../components/ui/OperationSelector';
import { LayerControl } from '../components/ui/LayerControl';
import { GeofenceList } from '../components/ui/GeofenceList';
import { DrawingTools } from '../components/ui/DrawingTools';
import { GeofenceFormModal, GeofenceFormData } from '../components/ui/GeofenceFormModal';
import { useGeofences, useDrawing, useCreateGeofence, DrawnGeometry } from '../hooks';
import { GeofenceTriggerOn, GeofenceType } from '../types/geofence';
import { Layer } from 'leaflet';

// Mock operations - in production, this would come from an API
const MOCK_OPERATIONS = [
  { id: '1', name: 'Mina Norte - Setor A' },
  { id: '2', name: 'Mina Norte - Setor B' },
  { id: '3', name: 'Mina Sul - Setor C' },
];

// Mock vehicles - in production, this would come from an API
const MOCK_VEHICLES = [
  { id: 1, name: 'Caminhão 01', plate: 'ABC-1234' },
  { id: 2, name: 'Caminhão 02', plate: 'ABC-1235' },
  { id: 3, name: 'Escavadeira 01', plate: 'DEF-5678' },
  { id: 4, name: 'Retroescavadeira 01', plate: 'GHI-9012' },
];

/**
 * Dashboard Page Component
 * Main page for viewing and managing geofences on the map
 * Includes drawing tools for creating new geofences
 */
export default function DashboardPage() {
  const [selectedOperationId, setSelectedOperationId] = useState<string | null>(null);
  const [geofencesVisible, setGeofencesVisible] = useState(true);
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingGeofenceId, setEditingGeofenceId] = useState<string | null>(null);
  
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
        vehicleIds: formData.specificVehiclesEnabled ? formData.vehicleIds : null,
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
                  Modo Desenho: {activeTool === 'polygon' ? 'Polígono' : activeTool === 'rectangle' ? 'Retângulo' : activeTool === 'circle' ? 'Círculo' : 'Selecione uma ferramenta'}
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
        availableVehicles={MOCK_VEHICLES}
        isEditing={isEditMode}
      />
    </div>
  );
}
