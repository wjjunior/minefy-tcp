'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { useQuery } from '@apollo/client/react';
import { AlertTriangle, ChevronLeft, ChevronRight, Menu, Truck } from 'lucide-react';
import { SankeyChart } from '../../components/dashboard/SankeyChart';
import { Sidebar } from '../../components/dashboard';
import { GET_MY_OPERATIONS, GET_VEHICLES_ON_MAP } from '../../lib/graphql';
import { GET_TRIPS, GET_TRIPS_SANKEY } from '../../lib/graphql/trips';

/**
 * Local result shapes for the trips page.
 *
 * Ideally these would be produced by GraphQL codegen, but the trips schema
 * (TripsFilterInput / trips / tripsSankey) is not yet exported in
 * platform/src/schema.gql, so codegen can't validate the query. Until the
 * platform schema export is fixed, we declare the response shapes here to
 * avoid the previous `as Record<string, any>` escape hatches. If the server
 * ever returns fewer fields than expected, the mismatch surfaces at runtime
 * rather than being silently swallowed by `any`.
 */
interface TripItem {
  id: string;
  vehicleId: string;
  vehiclePlate: string;
  originGeofenceId: number | null;
  originName: string | null;
  originType: string | null;
  destinationGeofenceId: number | null;
  destinationName: string | null;
  destinationType: string | null;
  loadStartAt: string | null;
  loadEndAt: string | null;
  unloadStartAt: string | null;
  unloadEndAt: string | null;
  queueTimeSecs: number | null;
  loadingTimeSecs: number | null;
  travelTimeSecs: number | null;
  totalCycleTimeSecs: number | null;
  status: string;
}

interface TripsQueryResult {
  trips: {
    items: TripItem[];
    total: number;
    unclassifiedCount: number;
  } | null;
}

interface SankeyFlowResult {
  originGeofenceId: number;
  originName: string;
  destinationGeofenceId: number;
  destinationName: string;
  tripCount: number;
  avgTravelTimeSecs: number;
}

interface TripsSankeyQueryResult {
  tripsSankey: {
    flows: SankeyFlowResult[];
    computedAt: string | null;
    unclassifiedCount: number;
  } | null;
}

// Helper to format seconds into readable duration
function formatDuration(secs: number | null | undefined): string {
  if (secs == null) return '\u2014';
  const hours = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  if (hours > 0) return `${hours}h ${mins}m`;
  return `${mins}m`;
}

// Helper to format date
function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '\u2014';
  return new Date(dateStr).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Status badge component
function StatusBadge({ status }: { status: string }) {
  const isComplete = status === 'complete';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
        isComplete
          ? 'bg-green-100 text-green-800'
          : 'bg-yellow-100 text-yellow-800'
      }`}
    >
      {isComplete ? 'Completa' : 'Em andamento'}
    </span>
  );
}

function TripsPageContent() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Default date range: last 7 days
  const today = new Date();
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 7);

  const [operationId, setOperationId] = useState('');
  const [startDate, setStartDate] = useState(weekAgo.toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(today.toISOString().split('T')[0]);
  const [vehicleId, setVehicleId] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 20;

  // Load operations
  const { data: operationsData } = useQuery<{
    operations: { id: string; name: string }[];
  }>(GET_MY_OPERATIONS);
  const operations = operationsData?.operations ?? [];

  // Auto-select first operation
  useEffect(() => {
    if (!operationId && operations.length > 0) {
      setOperationId(operations[0].id);
    }
  }, [operations, operationId]);

  // Load vehicles for selected operation
  const { data: vehiclesData } = useQuery<{
    vehiclesOnMap: Array<{ id: string; plate: string; model: string | null }>;
  }>(GET_VEHICLES_ON_MAP, {
    variables: {
      filter: operationId ? { operationIds: [operationId] } : undefined,
    },
    skip: !operationId,
  });
  const vehicles = vehiclesData?.vehiclesOnMap ?? [];

  // Build filter input
  const filterInput = useMemo(() => {
    if (!operationId) return null;
    return {
      operationId,
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate + 'T23:59:59').toISOString(),
      ...(vehicleId ? { vehicleId } : {}),
      limit: pageSize,
      offset: page * pageSize,
    };
  }, [operationId, startDate, endDate, vehicleId, page]);

  // Queries (skip if no filter)
  const { data: tripsData, loading: tripsLoading } = useQuery<TripsQueryResult>(GET_TRIPS, {
    variables: { input: filterInput },
    skip: !filterInput,
  });

  const { data: sankeyData, loading: sankeyLoading } = useQuery<TripsSankeyQueryResult>(
    GET_TRIPS_SANKEY,
    {
      variables: { input: filterInput },
      skip: !filterInput,
    }
  );

  const tripsResult = tripsData?.trips;
  const trips: TripItem[] = tripsResult?.items ?? [];
  const totalTrips = tripsResult?.total ?? 0;
  const tripsUnclassified = tripsResult?.unclassifiedCount ?? 0;
  const sankeyResult = sankeyData?.tripsSankey;
  const sankeyFlows: SankeyFlowResult[] = sankeyResult?.flows ?? [];
  const sankeyUnclassified = sankeyResult?.unclassifiedCount ?? 0;
  const unclassifiedCount = sankeyUnclassified || tripsUnclassified;

  const totalPages = Math.ceil(totalTrips / pageSize);

  // Reset page when filters change
  useEffect(() => {
    setPage(0);
  }, [operationId, startDate, endDate, vehicleId]);

  // Skeleton loader
  const TableSkeleton = () => (
    <div className="space-y-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-12 bg-gray-100 rounded-lg animate-pulse" />
      ))}
    </div>
  );

  return (
    <div className="h-screen flex bg-gray-50">
      {/* Desktop Sidebar */}
      <div className="hidden md:contents">
        <Sidebar
          isOpen={sidebarOpen}
          onToggle={() => setSidebarOpen(!sidebarOpen)}
          currentPath="/dashboard/trips"
        />
      </div>

      {/* Mobile Sidebar */}
      <Sidebar
        isOpen={mobileSidebarOpen}
        onToggle={() => setMobileSidebarOpen(!mobileSidebarOpen)}
        onClose={() => setMobileSidebarOpen(false)}
        currentPath="/dashboard/trips"
        isMobile
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 shadow-sm">
          <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setMobileSidebarOpen(true)}
                className="md:hidden p-2 -ml-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <Menu className="w-6 h-6 text-gray-600" />
              </button>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Viagens</h1>
                <p className="text-sm text-gray-500 hidden sm:block">
                  Fluxo de viagens entre pontos de carga e descarga
                </p>
              </div>
            </div>
            {totalTrips > 0 && (
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <Truck className="w-4 h-4" />
                <span>{totalTrips} viagens</span>
              </div>
            )}
          </div>
        </header>

        {/* Dashboard Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">
            {/* Filter Bar */}
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Operation Selector */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Operacao
                  </label>
                  <select
                    value={operationId}
                    onChange={(e) => setOperationId(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  >
                    <option value="">Selecione uma operacao</option>
                    {operations.map((op: { id: string; name: string }) => (
                      <option key={op.id} value={op.id}>
                        {op.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Start Date */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Data Inicio
                  </label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  />
                </div>

                {/* End Date */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Data Fim
                  </label>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  />
                </div>

                {/* Vehicle Selector */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Veiculo
                  </label>
                  <select
                    value={vehicleId}
                    onChange={(e) => setVehicleId(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                  >
                    <option value="">Todos os veiculos</option>
                    {vehicles.map((v: { id: string; plate: string; model: string | null }) => (
                      <option key={v.id} value={v.id}>
                        {v.plate}{v.model ? ` - ${v.model}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Empty state: no operation selected */}
            {!operationId && (
              <div className="bg-white rounded-xl border border-gray-200 p-12 shadow-sm text-center">
                <Truck className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  Selecione uma operacao
                </h3>
                <p className="text-sm text-gray-500">
                  Escolha uma operacao no filtro acima para visualizar as viagens.
                </p>
              </div>
            )}

            {/* Content when operation is selected */}
            {operationId && (
              <>
                {/* Unclassified warning */}
                {unclassifiedCount > 0 && (
                  <div className="flex items-center gap-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 px-4 py-3 rounded-lg">
                    <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                    <span>
                      {unclassifiedCount} viagem{unclassifiedCount !== 1 ? 's' : ''} nao classificada{unclassifiedCount !== 1 ? 's' : ''} no periodo selecionado.
                    </span>
                  </div>
                )}

                {/* Sankey Chart Section */}
                <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
                  <h2 className="text-lg font-semibold text-gray-900 mb-4">
                    Fluxo de Viagens
                  </h2>
                  {sankeyLoading ? (
                    <div className="h-[400px] bg-gray-50 rounded-lg animate-pulse" />
                  ) : sankeyFlows.length > 0 ? (
                    <SankeyChart flows={sankeyFlows} height={400} />
                  ) : (
                    <div className="flex items-center justify-center h-64 text-gray-500 text-sm">
                      Nenhum dado de viagem disponivel para o periodo selecionado.
                    </div>
                  )}
                </div>

                {/* Trips Table */}
                <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
                  <div className="px-6 py-4 border-b border-gray-200">
                    <h2 className="text-lg font-semibold text-gray-900">
                      Lista de Viagens
                    </h2>
                  </div>

                  {tripsLoading ? (
                    <div className="p-6">
                      <TableSkeleton />
                    </div>
                  ) : trips.length === 0 ? (
                    <div className="p-12 text-center">
                      <p className="text-sm text-gray-500">
                        Nenhuma viagem encontrada para o periodo selecionado.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                              <th className="px-6 py-3 text-left font-medium text-gray-600">
                                Veiculo
                              </th>
                              <th className="px-6 py-3 text-left font-medium text-gray-600">
                                Origem
                              </th>
                              <th className="px-6 py-3 text-left font-medium text-gray-600">
                                Destino
                              </th>
                              <th className="px-6 py-3 text-left font-medium text-gray-600">
                                Inicio
                              </th>
                              <th className="px-6 py-3 text-left font-medium text-gray-600">
                                Fim
                              </th>
                              <th className="px-6 py-3 text-left font-medium text-gray-600">
                                Duracao
                              </th>
                              <th className="px-6 py-3 text-left font-medium text-gray-600">
                                Status
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100">
                            {trips.map((trip) => (
                              <tr
                                key={trip.id}
                                className="hover:bg-gray-50 transition-colors"
                              >
                                <td className="px-6 py-3 font-medium text-gray-900">
                                  {trip.vehiclePlate}
                                </td>
                                <td className="px-6 py-3 text-gray-700">
                                  {trip.originName || '\u2014'}
                                </td>
                                <td className="px-6 py-3 text-gray-700">
                                  {trip.destinationName || '\u2014'}
                                </td>
                                <td className="px-6 py-3 text-gray-600">
                                  {formatDate(trip.loadStartAt)}
                                </td>
                                <td className="px-6 py-3 text-gray-600">
                                  {formatDate(trip.unloadEndAt)}
                                </td>
                                <td className="px-6 py-3 text-gray-600">
                                  {formatDuration(trip.totalCycleTimeSecs)}
                                </td>
                                <td className="px-6 py-3">
                                  <StatusBadge status={trip.status} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Pagination */}
                      <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                        <p className="text-sm text-gray-600">
                          Mostrando {page * pageSize + 1} a{' '}
                          {Math.min((page + 1) * pageSize, totalTrips)} de{' '}
                          {totalTrips} viagens
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => setPage((p) => Math.max(0, p - 1))}
                            disabled={page === 0}
                            className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <ChevronLeft className="w-4 h-4 text-gray-600" />
                          </button>
                          <span className="text-sm text-gray-600">
                            {page + 1} / {totalPages || 1}
                          </span>
                          <button
                            onClick={() =>
                              setPage((p) =>
                                Math.min(totalPages - 1, p + 1)
                              )
                            }
                            disabled={page >= totalPages - 1}
                            className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <ChevronRight className="w-4 h-4 text-gray-600" />
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default function TripsPage() {
  return (
    <React.Suspense
      fallback={
        <div className="h-screen flex items-center justify-center bg-gray-50">
          <div className="text-gray-500">Carregando...</div>
        </div>
      }
    >
      <TripsPageContent />
    </React.Suspense>
  );
}
