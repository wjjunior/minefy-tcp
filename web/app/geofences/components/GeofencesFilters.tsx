'use client';

import { GeofenceType, GeofenceStatus } from '../../types/geofence';
import { GeofenceFilter } from '../../hooks/useGeofencesManagement';

interface GeofencesFiltersProps {
  filter: GeofenceFilter;
  onFilterChange: (filter: Partial<GeofenceFilter>) => void;
  onReset: () => void;
  resultCount: number;
  totalCount: number;
}

export function GeofencesFilters({
  filter,
  onFilterChange,
  onReset,
  resultCount,
  totalCount,
}: GeofencesFiltersProps) {
  const hasActiveFilters =
    filter.search || filter.type !== null || filter.status !== null;

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        {/* Search */}
        <div className="flex-1 min-w-0">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg
                className="h-5 w-5 text-gray-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </div>
            <input
              type="text"
              placeholder="Buscar por nome..."
              value={filter.search || ''}
              onChange={(e) => onFilterChange({ search: e.target.value })}
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-md leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
            />
          </div>
        </div>

        {/* Type Filter */}
        <div className="sm:w-40">
          <select
            value={filter.type || ''}
            onChange={(e) =>
              onFilterChange({
                type: e.target.value
                  ? (e.target.value as GeofenceType)
                  : null,
              })
            }
            className="block w-full pl-3 pr-10 py-2 text-base border border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
          >
            <option value="">Todos os tipos</option>
            <option value={GeofenceType.POLYGON}>Polígono</option>
            <option value={GeofenceType.CIRCLE}>Círculo</option>
          </select>
        </div>

        {/* Status Filter */}
        <div className="sm:w-40">
          <select
            value={filter.status || ''}
            onChange={(e) =>
              onFilterChange({
                status: e.target.value
                  ? (e.target.value as GeofenceStatus)
                  : null,
              })
            }
            className="block w-full pl-3 pr-10 py-2 text-base border border-gray-300 focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm rounded-md"
          >
            <option value="">Todos os status</option>
            <option value={GeofenceStatus.ACTIVE}>Ativo</option>
            <option value={GeofenceStatus.INACTIVE}>Inativo</option>
          </select>
        </div>

        {/* Reset Button */}
        {hasActiveFilters && (
          <button
            onClick={onReset}
            className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <svg
              className="h-4 w-4 mr-1.5 text-gray-500"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            Limpar
          </button>
        )}
      </div>

      {/* Results count */}
      <div className="text-sm text-gray-500">
        Mostrando {resultCount} de {totalCount} geocercas
        {hasActiveFilters && ' (filtrado)'}
      </div>
    </div>
  );
}
