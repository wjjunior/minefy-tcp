'use client';

import { useMemo, useRef, useState, useCallback, useEffect } from 'react';
import { MapContainer as LeafletMapContainer, TileLayer, LayersControl, FeatureGroup, useMap } from 'react-leaflet';
import type { Map as LeafletMapType } from 'leaflet';
import { Geofence, GeofenceType } from '../../types/geofence';
import { Vehicle } from '../../types/vehicle';
import { GeofenceLayer } from './GeofenceLayer';
import { DrawingControl } from './DrawingControl';
import { VehicleLayer } from './VehicleLayer';
import { MapControls } from './MapControls';
import { VehicleDetailPanel } from './VehicleDetailPanel';
import { DrawnGeometry } from '../../hooks/useDrawing';

const { BaseLayer, Overlay } = LayersControl;

interface LeafletMapProps {
  geofences: Geofence[];
  vehicles: Vehicle[];
  selectedOperationId: string | null;
  geofencesVisible: boolean;
  vehiclesVisible: boolean;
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
 * Calculate bounds from geofences and vehicles
 */
function calculateBounds(
  geofences: Geofence[], 
  vehicles: Vehicle[]
): [[number, number], [number, number]] | null {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  let hasCoords = false;

  // Process geofences
  for (const geofence of geofences) {
    const coords = geofence.geometry.coordinates;
    if (!coords) continue;

    if (geofence.type === GeofenceType.POLYGON) {
      const polygonCoords = coords as number[][][];
      if (polygonCoords[0]) {
        for (const [lng, lat] of polygonCoords[0]) {
          minLat = Math.min(minLat, lat);
          maxLat = Math.max(maxLat, lat);
          minLng = Math.min(minLng, lng);
          maxLng = Math.max(maxLng, lng);
          hasCoords = true;
        }
      }
    } else if (geofence.type === GeofenceType.CIRCLE) {
      const pointCoords = coords as number[];
      const lng = pointCoords[0];
      const lat = pointCoords[1];
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
      hasCoords = true;
    }
  }

  // Process vehicles
  for (const vehicle of vehicles) {
    if (vehicle.position) {
      const { lat, lng } = vehicle.position;
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
      hasCoords = true;
    }
  }

  if (!hasCoords) return null;

  return [[minLat, minLng], [maxLat, maxLng]];
}

/**
 * Map controller component to handle map instance operations
 */
function MapController({ 
  geofences, 
  selectedOperationId,
  vehicles
}: { 
  geofences: Geofence[]; 
  selectedOperationId: string | null;
  vehicles: Vehicle[];
}) {
  const map = useMap();
  const prevOperationId = useRef<string | null>(null);

  // Fit bounds when operation changes or geofences/vehicles load
  useEffect(() => {
    if (selectedOperationId !== prevOperationId.current) {
      const bounds = calculateBounds(geofences, vehicles);
      if (bounds) {
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
      }
      prevOperationId.current = selectedOperationId;
    }
  }, [geofences, vehicles, selectedOperationId, map]);

  return null;
}

/**
 * Main Leaflet Map Component
 * Renders the map with tile layers, geofence overlays, and vehicle markers
 */
export default function LeafletMap({
  geofences,
  vehicles,
  selectedOperationId,
  geofencesVisible,
  vehiclesVisible,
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
  
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [followedVehicleId, setFollowedVehicleId] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const effectiveDrawingLayerRef = drawingLayerRef || internalDrawingLayerRef;

  // Handle vehicle marker click
  const handleVehicleClick = useCallback((vehicle: Vehicle) => {
    setSelectedVehicle(vehicle);
    setIsPanelOpen(true);
  }, []);

  // Handle center on vehicle
  const handleCenterOnVehicle = useCallback((vehicle: Vehicle) => {
    if (mapRef.current && vehicle.position) {
      mapRef.current.setView([vehicle.position.lat, vehicle.position.lng], 16);
    }
  }, []);

  // Handle follow vehicle toggle
  const handleFollowVehicle = useCallback((vehicleId: string | null) => {
    setFollowedVehicleId(vehicleId);
  }, []);

  // Handle close panel
  const handleClosePanel = useCallback(() => {
    setIsPanelOpen(false);
    setSelectedVehicle(null);
  }, []);

  // Handle fullscreen toggle
  const handleFullscreenToggle = useCallback(() => {
    setIsFullscreen(prev => !prev);
  }, []);

  // Handle reset view
  const handleResetView = useCallback(() => {
    if (mapRef.current) {
      const bounds = calculateBounds(geofences, vehicles);
      if (bounds) {
        mapRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
      } else {
        mapRef.current.setView(center, zoom);
      }
    }
  }, [geofences, vehicles, center, zoom]);

  // Follow vehicle effect
  useEffect(() => {
    if (!followedVehicleId || !mapRef.current) return;

    const vehicle = vehicles.find(v => v.id === followedVehicleId);
    if (vehicle?.position) {
      mapRef.current.panTo([vehicle.position.lat, vehicle.position.lng]);
    }
  }, [followedVehicleId, vehicles]);

  // Memoize geofence layers
  const geofenceLayers = useMemo(() => {
    if (!geofencesVisible) return null;
    const visibleGeofences = geofences.slice(0, 50);
    return visibleGeofences.map((geofence) => (
      <GeofenceLayer key={geofence.id} geofence={geofence} />
    ));
  }, [geofences, geofencesVisible]);

  // Memoize vehicle layers
  const vehicleLayers = useMemo(() => {
    if (!vehiclesVisible) return null;
    return (
      <VehicleLayer
        vehicles={vehicles}
        followedVehicleId={followedVehicleId}
        onVehicleClick={handleVehicleClick}
      />
    );
  }, [vehicles, vehiclesVisible, followedVehicleId, handleVehicleClick]);

  return (
    <>
      <LeafletMapContainer
        center={center}
        zoom={zoom}
        className={`w-full h-full ${isFullscreen ? 'fixed inset-0 z-50' : ''}`}
        ref={mapRef}
        zoomControl={false}
      >
        <MapController 
          geofences={geofences} 
          selectedOperationId={selectedOperationId}
          vehicles={vehicles}
        />
        
        {/* Custom Map Controls */}
        <MapControls
          onFullscreenToggle={handleFullscreenToggle}
          onResetView={handleResetView}
          isFullscreen={isFullscreen}
        />
        
        {/* Drawing Control */}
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

          {/* Vehicles Overlay */}
          <Overlay checked={vehiclesVisible} name="Veículos">
            <FeatureGroup>
              {vehicleLayers}
            </FeatureGroup>
          </Overlay>
        </LayersControl>
      </LeafletMapContainer>

      {/* Vehicle Detail Panel */}
      <VehicleDetailPanel
        vehicle={selectedVehicle}
        isOpen={isPanelOpen}
        onClose={handleClosePanel}
        onCenterOnVehicle={handleCenterOnVehicle}
        onFollowVehicle={handleFollowVehicle}
        isFollowing={followedVehicleId === selectedVehicle?.id}
      />
    </>
  );
}
