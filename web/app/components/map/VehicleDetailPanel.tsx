'use client';

import { useEffect, useRef } from 'react';
import { Vehicle } from '../../types/vehicle';
import { useVehicleSubscription } from '../../hooks/useVehicleSubscription';

interface VehicleDetailPanelProps {
  vehicle: Vehicle | null;
  isOpen: boolean;
  onClose: () => void;
  onCenterOnVehicle: (vehicle: Vehicle) => void;
  onFollowVehicle: (vehicleId: string | null) => void;
  isFollowing: boolean;
}

/**
 * Format speed for display
 */
function formatSpeed(speed?: number): string {
  if (speed === undefined || speed === null) return '--';
  return `${Math.round(speed)} km/h`;
}

/**
 * Format distance for display
 */
function formatDistance(distance?: number): string {
  if (distance === undefined || distance === null) return '--';
  if (distance < 1000) return `${Math.round(distance)} m`;
  return `${(distance / 1000).toFixed(1)} km`;
}

/**
 * Format timestamp for display
 */
function formatTimestamp(timestamp?: string): string {
  if (!timestamp) return '--';
  const date = new Date(timestamp);
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

/**
 * Get status badge color
 */
function getStatusBadgeClass(status: string): string {
  switch (status) {
    case 'online':
    case 'moving':
      return 'bg-green-100 text-green-800 border-green-200';
    case 'idle':
      return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'alert':
      return 'bg-red-100 text-red-800 border-red-200';
    case 'offline':
      return 'bg-gray-100 text-gray-800 border-gray-200';
    default:
      return 'bg-gray-100 text-gray-800 border-gray-200';
  }
}

/**
 * Get status label
 */
function getStatusLabel(status: string): string {
  switch (status) {
    case 'online':
      return 'Online';
    case 'moving':
      return 'Em movimento';
    case 'idle':
      return 'Parado';
    case 'alert':
      return 'Alerta';
    case 'offline':
      return 'Offline';
    default:
      return 'Desconhecido';
  }
}

/**
 * Vehicle Detail Panel Component
 * Slide-over drawer showing complete vehicle information
 */
export function VehicleDetailPanel({
  vehicle,
  isOpen,
  onClose,
  onCenterOnVehicle,
  onFollowVehicle,
  isFollowing,
}: VehicleDetailPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  
  // Subscribe to real-time updates for this vehicle
  const { telemetry, position, isConnected } = useVehicleSubscription(vehicle?.id || null);

  // Close on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [isOpen, onClose]);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        // Only close if clicking on the backdrop
        const target = e.target as HTMLElement;
        if (target.classList.contains('panel-backdrop')) {
          onClose();
        }
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      // Prevent body scroll
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!vehicle) return null;

  // Use real-time data if available, otherwise use vehicle data
  const currentPosition = position || vehicle.position;
  const currentTelemetry = telemetry || vehicle.telemetry;

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div 
          className="panel-backdrop fixed inset-0 bg-black/30 z-40 transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* Slide-over Panel */}
      <div
        ref={panelRef}
        className={`fixed top-0 right-0 h-full w-full max-w-md bg-white shadow-2xl z-50 transform transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="vehicle-panel-title"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-primary-600 to-primary-700 text-white p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              {vehicle.photoUrl ? (
                <img 
                  src={vehicle.photoUrl} 
                  alt={vehicle.plate}
                  className="w-16 h-16 rounded-full object-cover border-3 border-white shadow-md"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-white/20 flex items-center justify-center border-3 border-white">
                  <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                  </svg>
                </div>
              )}
              <div>
                <h2 id="vehicle-panel-title" className="text-2xl font-bold">{vehicle.plate}</h2>
                <p className="text-white/80 text-sm">
                  {vehicle.brand} {vehicle.model} {vehicle.year}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-white/80 hover:text-white transition-colors p-1 rounded-full hover:bg-white/10"
              aria-label="Fechar painel"
            >
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Connection Status */}
          <div className="mt-4 flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
            <span className="text-sm text-white/80">
              {isConnected ? 'Atualizações em tempo real' : 'Offline'}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="overflow-y-auto h-[calc(100%-200px)] p-6 space-y-6">
          {/* Status Badge */}
          <div className="flex items-center justify-between">
            <span className={`px-3 py-1 rounded-full text-sm font-medium border ${getStatusBadgeClass(vehicle.status)}`}>
              {getStatusLabel(vehicle.status)}
            </span>
            {vehicle.operationName && (
              <span className="text-sm text-gray-500">
                Operação: <span className="font-medium">{vehicle.operationName}</span>
              </span>
            )}
          </div>

          {/* Position Info */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
              <svg className="w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              Localização
            </h3>
            <div className="space-y-2 text-sm">
              {currentPosition ? (
                <>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Latitude:</span>
                    <span className="font-medium">{currentPosition.lat.toFixed(6)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Longitude:</span>
                    <span className="font-medium">{currentPosition.lng.toFixed(6)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500">Endereço:</span>
                    <span className="font-medium text-right max-w-[200px]">
                      {vehicle.geofenceStatus === 'inside' && vehicle.currentGeofenceName
                        ? `Dentro de ${vehicle.currentGeofenceName}`
                        : 'Fora de geocercas'}
                    </span>
                  </div>
                </>
              ) : (
                <p className="text-gray-500 italic">Posição não disponível</p>
              )}
            </div>
          </div>

          {/* Telemetry */}
          {currentTelemetry && (
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <svg className="w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                Telemetria
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-white rounded p-3">
                  <div className="text-xs text-gray-500 mb-1">Velocidade</div>
                  <div className="text-lg font-semibold text-primary-600">
                    {formatSpeed(currentTelemetry.speed)}
                  </div>
                </div>
                <div className="bg-white rounded p-3">
                  <div className="text-xs text-gray-500 mb-1">Direção</div>
                  <div className="text-lg font-semibold text-gray-700">
                    {currentTelemetry.heading !== undefined ? `${Math.round(currentTelemetry.heading)}°` : '--'}
                  </div>
                </div>
                {currentTelemetry.odometer !== undefined && (
                  <div className="bg-white rounded p-3">
                    <div className="text-xs text-gray-500 mb-1">Odômetro</div>
                    <div className="text-lg font-semibold text-gray-700">
                      {formatDistance(currentTelemetry.odometer)}
                    </div>
                  </div>
                )}
                {currentTelemetry.fuelLevel !== undefined && (
                  <div className="bg-white rounded p-3">
                    <div className="text-xs text-gray-500 mb-1">Combustível</div>
                    <div className="text-lg font-semibold text-gray-700">
                      {Math.round(currentTelemetry.fuelLevel)}%
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Driver Info */}
          {vehicle.driver && (
            <div className="bg-gray-50 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center gap-2">
                <svg className="w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
                Motorista
              </h3>
              <div className="flex items-center gap-3">
                {vehicle.driver.photoUrl ? (
                  <img 
                    src={vehicle.driver.photoUrl} 
                    alt={vehicle.driver.name}
                    className="w-12 h-12 rounded-full object-cover"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center">
                    <span className="text-primary-700 font-semibold text-lg">
                      {vehicle.driver.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
                <div>
                  <div className="font-medium">{vehicle.driver.name}</div>
                  {vehicle.driver.phone && (
                    <div className="text-sm text-gray-500">{vehicle.driver.phone}</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Last Update */}
          <div className="text-sm text-gray-500">
            Última atualização: {formatTimestamp(vehicle.lastUpdate)}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="absolute bottom-0 left-0 right-0 bg-white border-t p-4 space-y-2">
          <button
            onClick={() => onCenterOnVehicle(vehicle)}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            Centralizar no veículo
          </button>
          
          <button
            onClick={() => onFollowVehicle(isFollowing ? null : vehicle.id)}
            className={`w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg border-2 transition-colors ${
              isFollowing 
                ? 'border-red-500 text-red-600 hover:bg-red-50' 
                : 'border-primary-600 text-primary-600 hover:bg-primary-50'
            }`}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              {isFollowing ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              )}
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
            {isFollowing ? 'Parar de seguir' : 'Seguir veículo'}
          </button>

          <a
            href={`/vehicles/${vehicle.id}`}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 text-primary-600 hover:text-primary-700 transition-colors"
          >
            Ver página completa do veículo
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </a>
        </div>
      </div>
    </>
  );
}
