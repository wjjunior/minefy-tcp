'use client';

import { AlertEventFilter, AlertEventStatus, AlertSeverity } from '../types/alerts';
import { ALERT_STATUS_LABELS } from '../hooks/useAlerts';

interface AlertsFiltersProps {
  filter: AlertEventFilter;
  onFilterChange: (filter: Partial<AlertEventFilter>) => void;
  onReset: () => void;
  resultCount: number;
  totalCount: number;
}

const STATUS_OPTIONS = [
  { value: '', label: 'Todos' },
  { value: AlertEventStatus.NEW, label: ALERT_STATUS_LABELS[AlertEventStatus.NEW] },
  { value: AlertEventStatus.SEEN, label: ALERT_STATUS_LABELS[AlertEventStatus.SEEN] },
  { value: AlertEventStatus.ACKNOWLEDGED, label: ALERT_STATUS_LABELS[AlertEventStatus.ACKNOWLEDGED] },
  { value: AlertEventStatus.RESOLVED, label: ALERT_STATUS_LABELS[AlertEventStatus.RESOLVED] },
];

const SEVERITY_OPTIONS = [
  { value: '', label: 'Todas' },
  { value: AlertSeverity.LOW, label: 'Baixa' },
  { value: AlertSeverity.MEDIUM, label: 'Média' },
  { value: AlertSeverity.HIGH, label: 'Alta' },
  { value: AlertSeverity.CRITICAL, label: 'Crítica' },
];

export function AlertsFilters({
  filter,
  onFilterChange,
  onReset,
  resultCount,
  totalCount,
}: AlertsFiltersProps) {
  const hasActiveFilters = Boolean(
    filter.status || filter.severity || filter.fromDate || filter.toDate
  );

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
          {/* Status Filter */}
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700 whitespace-nowrap">
              Status:
            </label>
            <select
              value={filter.status || ''}
              onChange={(e) => onFilterChange({ status: e.target.value as AlertEventStatus || undefined })}
              className="block w-full sm:w-auto pl-3 pr-10 py-2 text-sm border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md border"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Severity Filter */}
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700 whitespace-nowrap">
              Severidade:
            </label>
            <select
              value={filter.severity || ''}
              onChange={(e) => onFilterChange({ severity: e.target.value as AlertSeverity || undefined })}
              className="block w-full sm:w-auto pl-3 pr-10 py-2 text-sm border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md border"
            >
              {SEVERITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Date Range */}
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700 whitespace-nowrap">
              De:
            </label>
            <input
              type="date"
              value={filter.fromDate || ''}
              onChange={(e) => onFilterChange({ fromDate: e.target.value || undefined })}
              className="block w-full sm:w-auto px-3 py-2 text-sm border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md border"
            />
          </div>

          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-700 whitespace-nowrap">
              Até:
            </label>
            <input
              type="date"
              value={filter.toDate || ''}
              onChange={(e) => onFilterChange({ toDate: e.target.value || undefined })}
              className="block w-full sm:w-auto px-3 py-2 text-sm border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md border"
            />
          </div>
        </div>

        {/* Result count and Reset */}
        <div className="flex items-center justify-between sm:justify-end gap-4">
          <span className="text-sm text-gray-500">
            {resultCount} de {totalCount} alertas
          </span>
          
          {hasActiveFilters && (
            <button
              onClick={onReset}
              className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
            >
              <svg className="h-4 w-4 mr-1.5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Limpar filtros
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
