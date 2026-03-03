'use client';

import { useMemo } from 'react';
import { Polyline, CircleMarker, Tooltip } from 'react-leaflet';
import { PositionHistoryPoint } from '../../types/vehicle';

interface VehicleTrajectoryProps {
  positions: PositionHistoryPoint[];
  visible?: boolean;
  color?: string;
  weight?: number;
  opacity?: number;
  showPoints?: boolean;
  showStartEnd?: boolean;
}

/**
 * Convert position history to Leaflet polyline coordinates
 * GeoJSON coordinates are [longitude, latitude], Leaflet expects [latitude, longitude]
 */
function convertToLeafletCoords(positions: PositionHistoryPoint[]): [number, number][] {
  if (!positions || positions.length === 0) return [];
  
  return positions
    .filter(p => p.latitude !== null && p.longitude !== null)
    .map(p => [p.latitude!, p.longitude!] as [number, number]);
}

/**
 * Format timestamp for display
 */
function formatTimestamp(timestamp: string | Date): string {
  const date = typeof timestamp === 'string' ? new Date(timestamp) : timestamp;
  return date.toLocaleTimeString('pt-BR', { 
    hour: '2-digit', 
    minute: '2-digit',
    second: '2-digit'
  });
}

/**
 * Format speed for display
 */
function formatSpeed(speed: number | null | undefined): string {
  if (speed === null || speed === undefined) return '--';
  return `${Math.round(speed)} km/h`;
}

/**
 * Vehicle Trajectory Component
 * Renders the path traveled by a vehicle using a polyline
 * Shows start/end markers and optional intermediate points
 */
export function VehicleTrajectory({
  positions,
  visible = true,
  color = '#3B82F6', // blue-500
  weight = 4,
  opacity = 0.8,
  showPoints = false,
  showStartEnd = true,
}: VehicleTrajectoryProps) {
  const coords = useMemo(() => convertToLeafletCoords(positions), [positions]);
  
  // Don't render if not visible or no coordinates
  if (!visible || coords.length < 2) return null;

  const startPoint = coords[0];
  const endPoint = coords[coords.length - 1];
  const startData = positions[0];
  const endData = positions[positions.length - 1];

  return (
    <>
      {/* Main trajectory polyline */}
      <Polyline
        positions={coords}
        pathOptions={{
          color,
          weight,
          opacity,
          lineCap: 'round',
          lineJoin: 'round',
          dashArray: undefined,
        }}
      />

      {/* Start point marker */}
      {showStartEnd && startPoint && (
        <CircleMarker
          center={startPoint}
          radius={8}
          pathOptions={{
            fillColor: '#10B981', // green-500
            fillOpacity: 1,
            color: '#FFFFFF',
            weight: 2,
          }}
        >
          <Tooltip direction="top" offset={[0, -10]} opacity={0.9}>
            <div className="text-sm">
              <div className="font-semibold text-green-600">Início da trajetória</div>
              <div className="text-gray-600">{formatTimestamp(startData.recordedAt)}</div>
              <div className="text-gray-500">Velocidade: {formatSpeed(startData.speed)}</div>
            </div>
          </Tooltip>
        </CircleMarker>
      )}

      {/* End point marker */}
      {showStartEnd && endPoint && (
        <CircleMarker
          center={endPoint}
          radius={8}
          pathOptions={{
            fillColor: '#EF4444', // red-500
            fillOpacity: 1,
            color: '#FFFFFF',
            weight: 2,
          }}
        >
          <Tooltip direction="top" offset={[0, -10]} opacity={0.9}>
            <div className="text-sm">
              <div className="font-semibold text-red-600">Fim da trajetória</div>
              <div className="text-gray-600">{formatTimestamp(endData.recordedAt)}</div>
              <div className="text-gray-500">Velocidade: {formatSpeed(endData.speed)}</div>
            </div>
          </Tooltip>
        </CircleMarker>
      )}

      {/* Intermediate points (optional) */}
      {showPoints && positions.map((pos, index) => {
        // Skip first and last (already shown as start/end)
        if (index === 0 || index === positions.length - 1) return null;
        // Only show every Nth point to avoid clutter
        if (index % 10 !== 0) return null;
        
        return (
          <CircleMarker
            key={index}
            center={[pos.latitude, pos.longitude]}
            radius={4}
            pathOptions={{
              fillColor: color,
              fillOpacity: 0.6,
              color: '#FFFFFF',
              weight: 1,
            }}
          >
            <Tooltip direction="top" offset={[0, -8]} opacity={0.9}>
              <div className="text-xs">
                <div className="font-medium">{formatTimestamp(pos.recordedAt)}</div>
                <div className="text-gray-500">{formatSpeed(pos.speed)}</div>
              </div>
            </Tooltip>
          </CircleMarker>
        );
      })}
    </>
  );
}

export default VehicleTrajectory;
