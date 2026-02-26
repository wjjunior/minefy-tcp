'use client';

import Link from 'next/link';

interface GeofencesEmptyStateProps {
  hasFilters: boolean;
  onClearFilters: () => void;
  operationId: string | null;
}

export function GeofencesEmptyState({
  hasFilters,
  onClearFilters,
  operationId,
}: GeofencesEmptyStateProps) {
  if (hasFilters) {
    return (
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
        <div className="mx-auto h-12 w-12 text-gray-400">
          <svg
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>
        <h3 className="mt-4 text-lg font-medium text-gray-900">
          Nenhuma geocerca encontrada
        </h3>
        <p className="mt-2 text-sm text-gray-500">
          Não encontramos geocercas com os filtros aplicados.
        </p>
        <div className="mt-6">
          <button
            onClick={onClearFilters}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-blue-700 bg-blue-100 hover:bg-blue-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            Limpar filtros
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
      <div className="mx-auto h-16 w-16 text-gray-300">
        <svg
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0121 18.382V7.618a1 1 0 01-.806-.984A10.325 10.325 0 0118.418 5.5m0 0L15 7m3.418-1.5L15 3m0 0V7m0-4v4"
          />
        </svg>
      </div>
      <h3 className="mt-4 text-lg font-medium text-gray-900">
        Nenhuma geocerca cadastrada
      </h3>
      <p className="mt-2 text-sm text-gray-500 max-w-sm mx-auto">
        Comece criando sua primeira geocerca para monitorar a entrada e saída de veículos em áreas específicas.
      </p>
      <div className="mt-6">
        {operationId ? (
          <Link
            href={`/dashboard?operation=${operationId}&draw=true`}
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            <svg
              className="-ml-1 mr-2 h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            Nova Geocerca
          </Link>
        ) : (
          <p className="text-sm text-gray-500">
            Selecione uma operação para começar
          </p>
        )}
      </div>
    </div>
  );
}
