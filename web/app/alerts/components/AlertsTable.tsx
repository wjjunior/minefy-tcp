'use client';

import { AlertEvent, AlertEventStatus, AlertSeverity } from '../types/alerts';
import { 
  ALERT_STATUS_LABELS, 
  ALERT_STATUS_COLORS, 
  ALERT_TYPE_LABELS,
  getSeverityIcon,
} from '../hooks/useAlerts';

interface AlertsTableProps {
  alerts: AlertEvent[];
  loading?: boolean;
  acknowledgingIds?: string[];
  resolvingIds?: string[];
  selectedAlerts?: string[];
  onSelect?: (id: string) => void;
  onSelectAll?: () => void;
  onDeselectAll?: () => void;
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

export function AlertsTable({
  alerts,
  loading = false,
  acknowledgingIds = [],
  resolvingIds = [],
  selectedAlerts = [],
  onSelect,
  onSelectAll,
  onDeselectAll,
  onViewDetails,
  onAcknowledge,
  onResolve,
}: AlertsTableProps) {
  const allSelected = alerts.length > 0 && alerts.every((a) => selectedAlerts.includes(a.id));
  const someSelected = selectedAlerts.length > 0 && !allSelected;

  return (
    <div className="bg-white shadow-sm rounded-lg border border-gray-200 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th scope="col" className="px-4 py-3 text-left">
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={(el) => {
                    if (el) {
                      el.indeterminate = someSelected;
                    }
                  }}
                  onChange={() => {
                    if (allSelected) {
                      onDeselectAll?.();
                    } else {
                      onSelectAll?.();
                    }
                  }}
                  className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                />
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Tipo
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Veículo
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Valor
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Horário
              </th>
              <th scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th scope="col" className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {loading && alerts.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                  <div className="flex justify-center items-center space-x-2">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                    <span>Carregando alertas...</span>
                  </div>
                </td>
              </tr>
            ) : alerts.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                  Nenhum alerta encontrado
                </td>
              </tr>
            ) : (
              alerts.map((alert) => {
                const isAcknowledging = acknowledgingIds.includes(alert.id);
                const isResolving = resolvingIds.includes(alert.id);
                const isSelected = selectedAlerts.includes(alert.id);

                return (
                  <tr
                    key={alert.id}
                    className={`hover:bg-gray-50 transition-colors ${
                      alert.status === AlertEventStatus.NEW ? 'bg-red-50/30' : ''
                    }`}
                  >
                    <td className="px-4 py-4 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onSelect?.(alert.id)}
                        className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                      />
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <span className="mr-2">{getSeverityIcon(alert.severity)}</span>
                        <span className="text-sm font-medium text-gray-900">
                          {getAlertTypeLabel(alert.alertRuleType)}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {alert.vehicleName || `Veículo #${alert.vehicleId}`}
                      </div>
                      {alert.vehiclePlate && (
                        <div className="text-xs text-gray-500">{alert.vehiclePlate}</div>
                      )}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="text-sm text-gray-900">{alert.triggerValue}</span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="text-sm text-gray-500">
                        {formatDate(alert.triggeredAt)}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${ALERT_STATUS_COLORS[alert.status]}`}
                      >
                        {ALERT_STATUS_LABELS[alert.status]}
                      </span>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end space-x-2">
                        <button
                          onClick={() => onViewDetails?.(alert)}
                          className="text-blue-600 hover:text-blue-900 px-2 py-1 rounded hover:bg-blue-50"
                          title="Ver detalhes"
                        >
                          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                          </svg>
                        </button>
                        
                        {alert.status !== AlertEventStatus.ACKNOWLEDGED && alert.status !== AlertEventStatus.RESOLVED && (
                          <button
                            onClick={() => onAcknowledge?.(alert)}
                            disabled={isAcknowledging}
                            className="text-yellow-600 hover:text-yellow-900 px-2 py-1 rounded hover:bg-yellow-50 disabled:opacity-50"
                            title="Reconhecer"
                          >
                            {isAcknowledging ? (
                              <div className="animate-spin h-5 w-5 border-b-2 border-yellow-600 rounded-full"></div>
                            ) : (
                              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </button>
                        )}
                        
                        {alert.status !== AlertEventStatus.RESOLVED && (
                          <button
                            onClick={() => onResolve?.(alert)}
                            disabled={isResolving}
                            className="text-green-600 hover:text-green-900 px-2 py-1 rounded hover:bg-green-50 disabled:opacity-50"
                            title="Resolver"
                          >
                            {isResolving ? (
                              <div className="animate-spin h-5 w-5 border-b-2 border-green-600 rounded-full"></div>
                            ) : (
                              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
