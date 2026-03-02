'use client';

import { useEffect, useMemo } from 'react';
import { Marker, Popup, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import { Vehicle, VehicleStatus } from '../../types/vehicle';

interface VehicleLayerProps {
  vehicles: Vehicle[];
  followedVehicleId: string | null;
  onVehicleClick: (vehicle: Vehicle) => void;
}

/**
 * Get color based on vehicle status
 */
function getStatusColor(status: VehicleStatus): string {
  switch (status) {
    case 'online':
    case 'moving':
      return '#10B981'; // green-500
    case 'idle':
      return '#F59E0B'; // amber-500
    case 'alert':
      return '#EF4444'; // red-500
    case 'offline':
      return '#6B7280'; // gray-500
    default:
      return '#9CA3AF'; // gray-400
  }
}

/**
 * Create custom vehicle icon
 */
function createVehicleIcon(status: VehicleStatus, heading: number = 0, isFollowed: boolean = false): L.DivIcon {
  const color = getStatusColor(status);
  const size = isFollowed ? 32 : 24;
  
  return L.divIcon({
    className: 'custom-vehicle-marker',
    html: `
      <div style="
        width: ${size}px;
        height: ${size}px;
        background-color: ${color};
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 2px 4px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        transform: rotate(${heading}deg);
        transition: all 0.3s ease;
      ">
        <svg width="${size * 0.5}" height="${size * 0.5}" viewBox="0 0 24 24" fill="white">
          <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/>
        </svg>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

/**
 * Format speed for display
 */
function formatSpeed(speed?: number): string {
  if (speed === undefined || speed === null) return '--';
  return `${Math.round(speed)} km/h`;
}

/**
 * Format timestamp for display
 */
function formatTimestamp(timestamp?: string): string {
  if (!timestamp) return '--';
  const date = new Date(timestamp);
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Vehicle Marker Component
 */
function VehicleMarker({
  vehicle,
  isFollowed,
  onClick,
}: {
  vehicle: Vehicle;
  isFollowed: boolean;
  onClick: (vehicle: Vehicle) => void;
}) {
  const position: [number, number] = vehicle.position 
    ? [vehicle.position.lat, vehicle.position.lng]
    : [0, 0];

  const icon = useMemo(() => 
    createVehicleIcon(vehicle.status, vehicle.position?.heading, isFollowed),
    [vehicle.status, vehicle.position?.heading, isFollowed]
  );

  if (!vehicle.position) return null;

  return (
    <Marker
      position={position}
      icon={icon}
      eventHandlers={{
        click: () => onClick(vehicle),
      }}
    >
      {/* Tooltip on hover */}
      <Tooltip direction="top" offset={[0, -12]} className="vehicle-tooltip">
        <div className="text-sm">
          <div className="font-semibold">{vehicle.plate}</div>
          <div className="text-gray-600">{formatSpeed(vehicle.position?.speed)}</div>
          {vehicle.driver && (
            <div className="text-gray-500 text-xs">{vehicle.driver.name}</div>
          )}
        </div>
      </Tooltip>

      {/* Popup on click */}
      <Popup>
        <div className="p-2 min-w-[200px]">
          <div className="flex items-center gap-2 mb-2">
            {vehicle.photoUrl ? (
              <img 
                src={vehicle.photoUrl} 
                alt={vehicle.plate}
                className="w-10 h-10 rounded-full object-cover"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                <svg className="w-6 h-6 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
              </div>
            )}
            <div>
              <div className="font-semibold text-lg">{vehicle.plate}</div>
              <div className="text-sm text-gray-500">
                {vehicle.brand} {vehicle.model}
              </div>
            </div>
          </div>
          
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Status:</span>
              <span className={`font-medium ${
                vehicle.status === 'online' || vehicle.status === 'moving' ? 'text-green-600' :
                vehicle.status === 'idle' ? 'text-amber-600' :
                vehicle.status === 'alert' ? 'text-red-600' :
                'text-gray-600'
              }`}>
                {vehicle.status === 'online' ? 'Online' :
                 vehicle.status === 'moving' ? 'Em movimento' :
                 vehicle.status === 'idle' ? 'Parado' :
                 vehicle.status === 'alert' ? 'Alerta' :
                 vehicle.status === 'offline' ? 'Offline' :
                 'Desconhecido'}
              </span>
            </div>
            
            <div className="flex justify-between">
              <span className="text-gray-500">Velocidade:</span>
              <span className="font-medium">{formatSpeed(vehicle.position?.speed)}</span>
            </div>
            
            {vehicle.driver && (
              <div className="flex justify-between">
                <span className="text-gray-500">Motorista:</span>
                <span className="font-medium">{vehicle.driver.name}</span>
              </div>
            )}
            
            <div className="flex justify-between">
              <span className="text-gray-500">Atualização:</span>
              <span className="font-medium">{formatTimestamp(vehicle.lastUpdate)}</span>
            </div>
          </div>

          <div className="mt-3 pt-2 border-t text-xs text-gray-400">
            Clique para mais detalhes
          </div>
        </div>
      </Popup>
    </Marker>
  );
}

/**
 * Vehicle Layer Component
 * Renders all vehicle markers on the map
 */
export function VehicleLayer({
  vehicles,
  followedVehicleId,
  onVehicleClick,
}: VehicleLayerProps) {
  const map = useMap();

  // Update map view when following a vehicle
  useEffect(() => {
    if (followedVehicleId) {
      const vehicle = vehicles.find(v => v.id === followedVehicleId);
      if (vehicle?.position) {
        map.panTo([vehicle.position.lat, vehicle.position.lng], { animate: true });
      }
    }
  }, [followedVehicleId, vehicles, map]);

  return (
    <>
      {vehicles.map((vehicle) => (
        <VehicleMarker
          key={vehicle.id}
          vehicle={vehicle}
          isFollowed={vehicle.id === followedVehicleId}
          onClick={onVehicleClick}
        />
      ))}
    </>
  );
}
