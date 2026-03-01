'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Geofence } from '../../types/geofence';
import { Vehicle } from '../../types/vehicle';
import { DrawingTool, DrawnGeometry } from '../../hooks/useDrawing';
import type { Layer } from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Dynamic import to avoid SSR issues with Leaflet
const LeafletMap = dynamic(() => import('./LeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-gray-100">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
    </div>
  ),
});

interface MapContainerProps {
  geofences: Geofence[];
  vehicles?: Vehicle[];
  selectedOperationId: string | null;
  geofencesVisible: boolean;
  vehiclesVisible?: boolean;
  center?: [number, number];
  zoom?: number;
  // Drawing props
  isDrawing?: boolean;
  activeDrawingTool?: DrawingTool;
  onGeometryDrawn?: (geometry: DrawnGeometry) => void;
  onDrawingStart?: () => void;
  onDrawingStop?: () => void;
  drawingLayerRef?: React.MutableRefObject<Layer | null>;
}

/**
 * Map Container Component
 * Handles dynamic loading of Leaflet and manages map state
 * Supports drawing tools for creating new geofences
 * Supports vehicle markers with real-time updates
 */
export function MapContainer({
  geofences,
  vehicles = [],
  selectedOperationId,
  geofencesVisible,
  vehiclesVisible = true,
  center = [-19.9167, -43.9345], // Belo Horizonte, MG (default)
  zoom = 12,
  // Drawing props
  isDrawing = false,
  activeDrawingTool = null,
  onGeometryDrawn,
  onDrawingStart,
  onDrawingStop,
  drawingLayerRef,
}: MapContainerProps) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <LeafletMap
      geofences={geofences}
      vehicles={vehicles}
      selectedOperationId={selectedOperationId}
      geofencesVisible={geofencesVisible}
      vehiclesVisible={vehiclesVisible}
      center={center}
      zoom={zoom}
      // Drawing props
      isDrawing={isDrawing}
      activeDrawingTool={activeDrawingTool}
      onGeometryDrawn={onGeometryDrawn}
      onDrawingStart={onDrawingStart}
      onDrawingStop={onDrawingStop}
      drawingLayerRef={drawingLayerRef}
    />
  );
}
