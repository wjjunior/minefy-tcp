'use client';

import { useMemo, useRef, useEffect } from 'react';
import { MapContainer as LeafletMapContainer, TileLayer, LayersControl, FeatureGroup, useMap } from 'react-leaflet';
import type { Map as LeafletMapType } from 'leaflet';
import { Geofence } from '../../types/geofence';
import { GeofenceLayer } from './GeofenceLayer';
import { DrawingControl } from './DrawingControl';
import { DrawnGeometry } from '../../hooks/useDrawing';

const { BaseLayer, Overlay } = LayersControl;

interface LeafletMapProps {
  geofences: Geofence[];
  selectedOperationId: string | null;
  geofencesVisible: boolean;
  center: [number, number];
  zoom: number;
  // Drawing props
  isDrawing?: boolean;
  activeDrawingTool?: import('../../hooks/useDrawing').DrawingTool;
  onGeometryDrawn?: (geometry: DrawnGeometry) => void;
  onDrawingStart?: () => void;
  onDrawingStop?: () => void;
  drawingLayerRef?: React.MutableRefObject<import('leaflet').Layer | null>;
}

/**
 * Map controller component to handle map instance operations
 */
function MapController({ 
  geofences, 
  selectedOperationId 
}: { 
  geofences: Geofence[]; 
  selectedOperationId: string | null;
}) {
  const map = useMap();
  const prevOperationId = useRef<string | null>(null);

  // Fit bounds when operation changes or geofences load
  useEffect(() => {
    if (geofences.length > 0 && selectedOperationId !== prevOperationId.current) {
      // Calculate bounds from geofences
      const bounds = calculateBounds(geofences);
      if (bounds) {
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
      }
      prevOperationId.current = selectedOperationId;
    }
  }, [geofences, selectedOperationId, map]);

  return null;
}

/**
 * Calculate bounds from geofences
 */
function calculateBounds(geofences: Geofence[]): [[number, number], [number, number]] | null {
  if (geofences.length === 0) return null;

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const geofence of geofences) {
    const coords = geofence.geometry.coordinates;
    if (!coords) continue;

    if (geofence.type === 'polygon') {
      const polygonCoords = coords as number[][][];
      if (polygonCoords[0]) {
        for (const [lng, lat] of polygonCoords[0]) {
          minLat = Math.min(minLat, lat);
          maxLat = Math.max(maxLat, lat);
          minLng = Math.min(minLng, lng);
          maxLng = Math.max(maxLng, lng);
        }
      }
    } else if (geofence.type === 'circle') {
      const pointCoords = coords as number[];
      const lng = pointCoords[0];
      const lat = pointCoords[1];
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
    }
  }

  if (minLat === Infinity) return null;

  return [[minLat, minLng], [maxLat, maxLng]];
}

/**
 * Main Leaflet Map Component
 * Renders the map with tile layers and geofence overlays
 * Supports drawing tools for creating new geofences
 */
export default function LeafletMap({
  geofences,
  selectedOperationId,
  geofencesVisible,
  center,
  zoom,
  // Drawing props
  isDrawing = false,
  activeDrawingTool = null,
  onGeometryDrawn,
  onDrawingStart,
  onDrawingStop,
  drawingLayerRef,
}: LeafletMapProps) {
  const mapRef = useRef<LeafletMapType | null>(null);
  const internalDrawingLayerRef = useRef<import('leaflet').Layer | null>(null);
  
  // Use external ref if provided, otherwise use internal
  const effectiveDrawingLayerRef = drawingLayerRef || internalDrawingLayerRef;

  // Memoize geofence layers to prevent unnecessary re-renders
  const geofenceLayers = useMemo(() => {
    if (!geofencesVisible) return null;
    
    // Limit to 50 geofences for performance
    const visibleGeofences = geofences.slice(0, 50);
    
    return visibleGeofences.map((geofence) => (
      <GeofenceLayer key={geofence.id} geofence={geofence} />
    ));
  }, [geofences, geofencesVisible]);

  return (
    <LeafletMapContainer
      center={center}
      zoom={zoom}
      className="w-full h-full"
      ref={mapRef}
      zoomControl={true}
    >
      <MapController geofences={geofences} selectedOperationId={selectedOperationId} />
      
      {/* Drawing Control - only render when in drawing mode */}
      {onGeometryDrawn && (
        <DrawingControl
          activeTool={activeDrawingTool}
          isDrawing={isDrawing}
          onGeometryDrawn={onGeometryDrawn}
          onDrawingStart={onDrawingStart}
          onDrawingStop={onDrawingStop}
          drawingLayerRef={effectiveDrawingLayerRef}
        />
      )}
      
      <LayersControl position="topright">
        {/* Base Layers */}
        <BaseLayer checked name="OpenStreetMap">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />
        </BaseLayer>
        
        <BaseLayer name="Satellite">
          <TileLayer
            attribution='&copy; <a href="https://www.esri.com/">Esri</a>'
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            maxZoom={19}
          />
        </BaseLayer>

        {/* Geofences Overlay */}
        <Overlay checked={geofencesVisible} name="Geocercas">
          <FeatureGroup>
            {geofenceLayers}
          </FeatureGroup>
        </Overlay>
      </LayersControl>
    </LeafletMapContainer>
  );
}
