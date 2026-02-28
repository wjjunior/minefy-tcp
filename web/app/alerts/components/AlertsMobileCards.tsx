'use client';

import { AlertEvent, AlertEventStatus } from '../types/alerts';
import { 
  ALERT_STATUS_LABELS, 
  ALERT_STATUS_COLORS, 
  ALERT_TYPE_LABELS,
  getSeverityIcon,
} from '../hooks/useAlerts';

interface AlertsMobileCardsProps {
  alerts: AlertEvent[];
  loading?: boolean;
  acknowledgingIds?: string[];
  resolvingIds?: string[];
  selectedAlerts?: string[];
  onSelect?: (id: string) => void;
  onViewDetails?: (alert: AlertEvent) => void;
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
  });
}

function getAlertTypeLabel(type?: string): string {
  if (!type) return 'Alerta';
  return ALERT_TYPE_LABELS[type] || type;
}

export function AlertsMobileCards({
  alerts,
  loading = false,
  acknowledgingIds = [],
  resolvingIds = [],
  selectedAlerts = [],
  onSelect,
  onViewDetails,
  onAcknowledge,
  onResolve,
}: AlertsMobileCardsProps) {
  if (loading && alerts.length === 0) {
    return (
      <div className="bg-white shadow-sm rounded-lg border border-gray-200 p-8 text-center">
        <div className="flex justify-center items-center space-x-2">
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
          <span className="text-gray-500">Carregando alertas...</span>
        </div>
      </div>
    );
  }

  if (alerts.length === 0) {
    return (
      <div className="bg-white shadow-sm rounded-lg border border-gray-200 p-8 text-center">
        <p className="text-gray-500">Nenhum alerta encontrado</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {alerts.map((alert) => {
        const isAcknowledging = acknowledgingIds.includes(alert.id);
        const isResolving = resolvingIds.includes(alert.id);
        const isSelected = selectedAlerts.includes(alert.id);

        return (
          <div
            key={alert.id}
            className={`bg-white rounded-lg shadow-sm border p-4 ${
              alert.status === AlertEventStatus.NEW ? 'border-red-300 bg-red-50/30' : 'border-gray-200'
            } ${isSelected ? 'ring-2 ring-blue-500' : ''}`}
          >
            {/* Header with checkbox and status */}
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center space-x-3">
                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => onSelect?.(alert.id)}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${ALERT_STATUS_COLORS[alert.status]}`}
                >
                  {ALERT_STATUS_LABELS[alert.status]}
                </span>
              </div>
              <span className="text-xs text-gray-500">
                {formatDate(alert.triggeredAt)}
              </span>
            </div>

            {/* Alert Type and Vehicle */}
            <div className="mb-3">
              <div className="flex items-center mb-1">
                <span className="mr-2">{getSeverityIcon(alert.severity)}</span>
                <span className="text-sm font-semibold text-gray-900">
                  {getAlertTypeLabel(alert.alertRuleType)}
                </span>
              </div>
              <div className="text-sm text-gray-700">
                {alert.vehicleName || `Veículo #${alert.vehicleId}`}
                {alert.vehiclePlate && (
                  <span className="text-xs text-gray-500 ml-1">({alert.vehiclePlate})</span>
                )}
              </div>
            </div>

            {/* Trigger Value */}
            <div className="mb-3 text-sm">
              <span className="text-gray-500">Valor: </span>
              <span className="text-gray-900 font-medium">{alert.triggerValue}</span>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-gray-100">
              <button
                onClick={() => onViewDetails?.(alert)}
                className="flex items-center px-3 py-1.5 text-sm text-blue-600 hover:text-blue-900 hover:bg-blue-50 rounded"
              >
                <svg className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                Detalhes
              </button>
              
              {alert.status !== AlertEventStatus.ACKNOWLEDGED && alert.status !== AlertEventStatus.RESOLVED && (
                <button
                  onClick={() => onAcknowledge?.(alert)}
                  disabled={isAcknowledging}
                  className="flex items-center px-3 py-1.5 text-sm text-yellow-600 hover:text-yellow-900 hover:bg-yellow-50 rounded disabled:opacity-50"
                >
                  {isAcknowledging ? (
                    <div className="animate-spin h-4 w-4 border-b-2 border-yellow-600 rounded-full mr-1"></div>
                  ) : (
                    <svg className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                  Reconhecer
                </button>
              )}
              
              {alert.status !== AlertEventStatus.RESOLVED && (
                <button
                  onClick={() => onResolve?.(alert)}
                  disabled={isResolving}
                  className="flex items-center px-3 py-1.5 text-sm text-green-600 hover:text-green-900 hover:bg-green-50 rounded disabled:opacity-50"
                >
                  {isResolving ? (
                    <div className="animate-spin h-4 w-4 border-b-2 border-green-600 rounded-full mr-1"></div>
                  ) : (
                    <svg className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  )}
                  Resolver
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
