'use client';

import { useMemo } from 'react';
import { Polygon, Circle, Tooltip } from 'react-leaflet';
import { Geofence, GeofenceType, GeofenceStatus } from '../../types/geofence';
import { hexToRgba, darkenColor } from '../../lib/colors';

interface GeofenceLayerProps {
  geofence: Geofence;
}

/**
 * Component to render a single geofence on the map
 * Supports both Polygon and Circle geofence types
 */
export function GeofenceLayer({ geofence }: GeofenceLayerProps) {
  const { fillColor, borderColor } = useMemo(() => {
    const baseColor = geofence.color || '#FF0000';
    return {
      fillColor: hexToRgba(baseColor, 0.3), // 30% transparency
      borderColor: darkenColor(baseColor, 20), // 20% darker for border
    };
  }, [geofence.color]);

  const pathOptions = useMemo(() => ({
    fillColor,
    fillOpacity: 1,
    color: borderColor,
    weight: 2,
    opacity: 1,
  }), [fillColor, borderColor]);

  // Render based on geofence type
  if (geofence.type === GeofenceType.CIRCLE) {
    // Circle geofence: GeoJSON coordinates are [longitude, latitude]
    const coords = geofence.geometry.coordinates as number[];
    if (!coords || coords.length < 2) return null;
    
    const center: [number, number] = [coords[1], coords[0]]; // [lat, lng]
    
    // For circle geofences, we need to extract radius from properties or use a default
    // The geometry is a Point, so we need radius from elsewhere
    // In this implementation, we'll use the coordinates to determine a default radius
    // or extract it from geometry if available
    const radius = extractRadius(geofence.geometry) || 100;

    return (
      <Circle
        center={center}
        radius={radius}
        pathOptions={pathOptions}
      >
        <Tooltip direction="top" offset={[0, -10]} opacity={0.9}>
          <div className="font-medium text-sm">
            {geofence.name}
          </div>
          <div className="text-xs text-gray-600">
            {geofence.status === GeofenceStatus.ACTIVE ? 'Ativa' : 'Inativa'}
          </div>
        </Tooltip>
      </Circle>
    );
  }

  // Polygon geofence
  if (geofence.type === GeofenceType.POLYGON) {
    const coords = geofence.geometry.coordinates as number[][][];
    if (!coords || !coords[0]) return null;

    // Convert GeoJSON coordinates [longitude, latitude] to Leaflet [latitude, longitude]
    const positions: [number, number][] = coords[0].map(
      (coord) => [coord[1], coord[0]]
    );

    return (
      <Polygon
        positions={positions}
        pathOptions={pathOptions}
      >
        <Tooltip direction="top" offset={[0, -10]} opacity={0.9}>
          <div className="font-medium text-sm">
            {geofence.name}
          </div>
          <div className="text-xs text-gray-600">
            {geofence.status === GeofenceStatus.ACTIVE ? 'Ativa' : 'Inativa'}
          </div>
        </Tooltip>
      </Polygon>
    );
  }

  return null;
}

/**
 * Extract radius from geometry properties or return default
 */
function extractRadius(geometry: { type: string; coordinates?: unknown }): number | null {
  // If geometry has a radius property in a non-standard way
  // This is a fallback - ideally the API should provide radius separately
  
  // Check if coordinates has more than 2 values (some implementations store radius as z coordinate)
  if (Array.isArray(geometry.coordinates) && geometry.coordinates.length >= 3) {
    const radius = geometry.coordinates[2];
    if (typeof radius === 'number' && radius > 0) {
      return radius;
    }
  }
  
  return null;
}
