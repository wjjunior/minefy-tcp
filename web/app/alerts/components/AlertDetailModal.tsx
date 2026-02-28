'use client';

import { useEffect, useRef } from 'react';
import { AlertEvent, AlertEventStatus } from '../types/alerts';
import { 
  ALERT_STATUS_LABELS, 
  ALERT_STATUS_COLORS, 
  ALERT_TYPE_LABELS,
  getSeverityIcon,
} from '../hooks/useAlerts';

interface AlertDetailModalProps {
  isOpen: boolean;
  alert: AlertEvent | null;
  onClose: () => void;
  onAcknowledge?: (alert: AlertEvent) => void;
  onResolve?: (alert: AlertEvent) => void;
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getAlertTypeLabel(type?: string): string {
  if (!type) return 'Alerta';
  return ALERT_TYPE_LABELS[type] || type;
}

export function AlertDetailModal({
  isOpen,
  alert,
  onClose,
  onAcknowledge,
  onResolve,
}: AlertDetailModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  // Handle click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(e.target as Node)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !alert) return null;

  const canAcknowledge = alert.status !== AlertEventStatus.ACKNOWLEDGED && alert.status !== AlertEventStatus.RESOLVED;
  const canResolve = alert.status !== AlertEventStatus.RESOLVED;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-gray-500 bg-opacity-75 transition-opacity" />

      {/* Modal */}
      <div className="flex min-h-full items-center justify-center p-4 text-center sm:p-0">
        <div
          ref={modalRef}
          className="relative transform overflow-hidden rounded-lg bg-white text-left shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-2xl"
        >
          {/* Header */}
          <div className="bg-gray-50 px-4 py-3 sm:px-6 flex items-center justify-between border-b border-gray-200">
            <div className="flex items-center">
              <span className="mr-2">{getSeverityIcon(alert.severity)}</span>
              <h3 className="text-lg font-semibold text-gray-900">
                {getAlertTypeLabel(alert.alertRuleType)}
              </h3>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-500 focus:outline-none"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Content */}
          <div className="px-4 py-5 sm:p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column - Alert Info */}
              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">
                    Informações do Alerta
                  </h4>
                  
                  <dl className="space-y-3">
                    <div>
                      <dt className="text-sm font-medium text-gray-500">Status</dt>
                      <dd className="mt-1">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${ALERT_STATUS_COLORS[alert.status]}`}
                        >
                          {ALERT_STATUS_LABELS[alert.status]}
                        </span>
                      </dd>
                    </div>

                    <div>
                      <dt className="text-sm font-medium text-gray-500">ID do Alerta</dt>
                      <dd className="mt-1 text-sm text-gray-900">{alert.id}</dd>
                    </div>

                    <div>
                      <dt className="text-sm font-medium text-gray-500">Valor do Gatilho</dt>
                      <dd className="mt-1 text-sm text-gray-900">{alert.triggerValue}</dd>
                    </div>

                    <div>
                      <dt className="text-sm font-medium text-gray-500">Data do Evento</dt>
                      <dd className="mt-1 text-sm text-gray-900">{formatDate(alert.triggeredAt)}</dd>
                    </div>

                    <div>
                      <dt className="text-sm font-medium text-gray-500">Criado em</dt>
                      <dd className="mt-1 text-sm text-gray-900">{formatDate(alert.createdAt)}</dd>
                    </div>
                  </dl>
                </div>

                {/* Vehicle Info */}
                <div>
                  <h4 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">
                    Veículo
                  </h4>
                  
                  <dl className="space-y-3">
                    <div>
                      <dt className="text-sm font-medium text-gray-500">Nome</dt>
                      <dd className="mt-1 text-sm text-gray-900">
                        {alert.vehicleName || `Veículo #${alert.vehicleId}`}
                      </dd>
                    </div>

                    {alert.vehiclePlate && (
                      <div>
                        <dt className="text-sm font-medium text-gray-500">Placa</dt>
                        <dd className="mt-1 text-sm text-gray-900">{alert.vehiclePlate}</dd>
                      </div>
                    )}

                    <div>
                      <dt className="text-sm font-medium text-gray-500">ID do Dispositivo</dt>
                      <dd className="mt-1 text-sm text-gray-900">{alert.deviceId}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              {/* Right Column - Position & Resolution */}
              <div className="space-y-4">
                {/* Position Info */}
                <div>
                  <h4 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">
                    Localização
                  </h4>
                  
                  {alert.position ? (
                    <dl className="space-y-3">
                      <div>
                        <dt className="text-sm font-medium text-gray-500">Latitude</dt>
                        <dd className="mt-1 text-sm text-gray-900">
                          {alert.position.latitude?.toFixed(6) || 'N/A'}
                        </dd>
                      </div>

                      <div>
                        <dt className="text-sm font-medium text-gray-500">Longitude</dt>
                        <dd className="mt-1 text-sm text-gray-900">
                          {alert.position.longitude?.toFixed(6) || 'N/A'}
                        </dd>
                      </div>

                      {alert.position.speed !== null && alert.position.speed !== undefined && (
                        <div>
                          <dt className="text-sm font-medium text-gray-500">Velocidade</dt>
                          <dd className="mt-1 text-sm text-gray-900">{alert.position.speed} km/h</dd>
                        </div>
                      )}

                      {alert.position.heading !== null && alert.position.heading !== undefined && (
                        <div>
                          <dt className="text-sm font-medium text-gray-500">Direção</dt>
                          <dd className="mt-1 text-sm text-gray-900">{alert.position.heading}°</dd>
                        </div>
                      )}

                      {alert.position.altitude !== null && alert.position.altitude !== undefined && (
                        <div>
                          <dt className="text-sm font-medium text-gray-500">Altitude</dt>
                          <dd className="mt-1 text-sm text-gray-900">{alert.position.altitude} m</dd>
                        </div>
                      )}
                    </dl>
                  ) : (
                    <p className="text-sm text-gray-500">Posição não disponível</p>
                  )}
                </div>

                {/* Resolution Info */}
                {(alert.resolvedBy || alert.resolvedAt) && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">
                      Resolução
                    </h4>
                    
                    <dl className="space-y-3">
                      {alert.resolvedBy && (
                        <div>
                          <dt className="text-sm font-medium text-gray-500">Resolvido por</dt>
                          <dd className="mt-1 text-sm text-gray-900">
                            {alert.resolvedByName || `Usuário #${alert.resolvedBy}`}
                          </dd>
                        </div>
                      )}

                      {alert.resolvedAt && (
                        <div>
                          <dt className="text-sm font-medium text-gray-500">Data da Resolução</dt>
                          <dd className="mt-1 text-sm text-gray-900">{formatDate(alert.resolvedAt)}</dd>
                        </div>
                      )}
                    </dl>
                  </div>
                )}

                {/* Notes */}
                {alert.notes && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">
                      Notas
                    </h4>
                    <p className="text-sm text-gray-900 bg-gray-50 p-3 rounded">
                      {alert.notes}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Mini Map Placeholder */}
            {alert.position?.latitude && alert.position?.longitude && (
              <div className="mt-6">
                <h4 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">
                  Mapa
                </h4>
                <div className="h-48 bg-gray-100 rounded-lg border border-gray-200 flex items-center justify-center">
                  <div className="text-center">
                    <svg className="mx-auto h-10 w-10 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <p className="mt-2 text-sm text-gray-500">
                      {alert.position.latitude.toFixed(6)}, {alert.position.longitude.toFixed(6)}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="bg-gray-50 px-4 py-3 sm:px-6 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <button
              onClick={onClose}
              className="inline-flex justify-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 shadow-sm hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              Fechar
            </button>
            
            {canAcknowledge && (
              <button
                onClick={() => alert && onAcknowledge?.(alert)}
                className="inline-flex justify-center rounded-md border border-transparent bg-yellow-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-yellow-700 focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-offset-2"
              >
                Reconhecer
              </button>
            )}
            
            {canResolve && (
              <button
                onClick={() => alert && onResolve?.(alert)}
                className="inline-flex justify-center rounded-md border border-transparent bg-green-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
              >
                Resolver
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
