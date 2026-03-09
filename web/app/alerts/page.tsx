'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@apollo/client/react';
import toast from 'react-hot-toast';
import {
  AlertsTable,
  AlertsMobileCards,
  AlertsFilters,
  AlertDetailModal,
  AcknowledgeModal,
  ResolveModal,
  AlertsEmptyState,
} from './components';
import { useAlerts } from './hooks/useAlerts';
import { AlertEvent, AlertEventStatus } from './types/alerts';
import { OperationSelector } from '../components/ui/OperationSelector';
import { GET_MY_OPERATIONS } from '../lib/graphql';

/**
 * Alerts Management Page
 * MNY-101: Tela de Alertas
 * 
 * Features:
 * - Table with columns: Type, Vehicle, Value, Time, Status, Actions
 * - Filters: status, severity, date range
 * - Status badges: new=red, acknowledged=yellow, resolved=green
 * - View Details: modal with map and full info
 * - Acknowledge: modal with note input
 * - Resolve: modal with note input
 * - Sound notification on new alert
 * - Toast notification with link
 * - Unread counter badge in header
 * - Empty state
 * - Infinite scroll pagination
 * - Responsive (mobile: cards instead of table)
 */
export default function AlertsPage() {
  const router = useRouter();
  const [selectedOperationId, setSelectedOperationId] = useState<string | null>(null);

  const { data: operationsData, loading: operationsLoading } = useQuery<{ operations: { id: string; name: string }[] }>(GET_MY_OPERATIONS);
  const operations = operationsData?.operations ?? [];

  // Modal states
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isAcknowledgeModalOpen, setIsAcknowledgeModalOpen] = useState(false);
  const [isResolveModalOpen, setIsResolveModalOpen] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState<AlertEvent | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Handle new alert notification
  const handleNewAlert = useCallback((alert: AlertEvent) => {
    toast.success(
      (t) => (
        <div className="flex flex-col">
          <span className="font-medium">Novo alerta recebido!</span>
          <span className="text-sm text-gray-600">
            {alert.vehicleName || `Veículo #${alert.vehicleId}`}: {alert.triggerValue}
          </span>
          <button
            onClick={() => {
              setSelectedAlert(alert);
              setIsDetailModalOpen(true);
              toast.dismiss(t.id);
            }}
            className="mt-2 text-sm text-blue-600 hover:text-blue-800 text-left"
          >
            Ver Alerta →
          </button>
        </div>
      ),
      { duration: 5000 }
    );
  }, []);

  // Alerts hook
  const {
    alerts,
    pagination,
    filteredAlerts,
    paginatedAlerts,
    unreadCount,
    hasMore,
    loadMore,
    loading,
    loadingMore,
    filter,
    applyFilter,
    resetFilters,
    selectedAlerts,
    toggleSelection,
    selectAll,
    deselectAll,
    acknowledgeAlert,
    resolveAlert,
    bulkAcknowledge,
    acknowledgingIds,
    resolvingIds,
    error,
    refetch,
  } = useAlerts({
    operationId: selectedOperationId,
    pageSize: 20,
    enableRealtime: true,
    onNewAlert: handleNewAlert,
  });

  // Auto-refresh every 30 seconds
  useEffect(() => {
    const intervalId = setInterval(() => {
      refetch();
    }, 30000);

    return () => clearInterval(intervalId);
  }, [refetch]);

  // Handle operation selection
  const handleSelectOperation = useCallback((operationId: string) => {
    setSelectedOperationId(operationId);
  }, []);

  // Handle view details
  const handleViewDetails = useCallback((alert: AlertEvent) => {
    setSelectedAlert(alert);
    setIsDetailModalOpen(true);
  }, []);

  // Handle acknowledge
  const handleAcknowledge = useCallback((alert: AlertEvent) => {
    setSelectedAlert(alert);
    setIsAcknowledgeModalOpen(true);
  }, []);

  // Handle acknowledge submit
  const handleAcknowledgeSubmit = useCallback(async (id: string, note?: string) => {
    setIsSubmitting(true);
    try {
      await acknowledgeAlert(id, note);
      setIsAcknowledgeModalOpen(false);
      setSelectedAlert(null);
      toast.success('Alerta reconhecido com sucesso');
    } catch (err) {
      console.error('Error acknowledging alert:', err);
      toast.error('Erro ao reconhecer alerta. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  }, [acknowledgeAlert]);

  // Handle acknowledge cancel
  const handleAcknowledgeCancel = useCallback(() => {
    setIsAcknowledgeModalOpen(false);
    setSelectedAlert(null);
  }, []);

  // Handle resolve
  const handleResolve = useCallback((alert: AlertEvent) => {
    setSelectedAlert(alert);
    setIsResolveModalOpen(true);
  }, []);

  // Handle resolve submit
  const handleResolveSubmit = useCallback(async (id: string, note?: string) => {
    setIsSubmitting(true);
    try {
      await resolveAlert(id, note);
      setIsResolveModalOpen(false);
      setSelectedAlert(null);
      toast.success('Alerta resolvido com sucesso');
    } catch (err) {
      console.error('Error resolving alert:', err);
      toast.error('Erro ao resolver alerta. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  }, [resolveAlert]);

  // Handle resolve cancel
  const handleResolveCancel = useCallback(() => {
    setIsResolveModalOpen(false);
    setSelectedAlert(null);
  }, []);

  // Handle bulk acknowledge
  const handleBulkAcknowledge = useCallback(async () => {
    if (selectedAlerts.length === 0) return;
    
    try {
      await bulkAcknowledge(selectedAlerts);
      toast.success(`${selectedAlerts.length} alertas reconhecidos com sucesso`);
    } catch (err) {
      console.error('Error bulk acknowledging alerts:', err);
      toast.error('Erro ao reconhecer alertas. Tente novamente.');
    }
  }, [bulkAcknowledge, selectedAlerts]);

  // Handle detail modal close
  const handleDetailClose = useCallback(() => {
    setIsDetailModalOpen(false);
    setSelectedAlert(null);
  }, []);

  // Infinite scroll
  const handleScroll = useCallback(() => {
    if (window.innerHeight + window.scrollY >= document.body.offsetHeight - 100) {
      loadMore();
    }
  }, [loadMore]);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  const hasActiveFilters = Boolean(
    filter.status || filter.severity || filter.fromDate || filter.toDate
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between h-auto sm:h-16 py-4 sm:py-0 gap-4">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-gray-900">
                Alertas
              </h1>
              {unreadCount > 0 && (
                <>
                  <span className="text-gray-400 hidden sm:inline">|</span>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
                    {unreadCount} não lidos
                  </span>
                </>
              )}
            </div>
            
            <div className="flex items-center gap-3">
              {error && (
                <div className="text-sm text-red-600 bg-red-50 px-3 py-1 rounded">
                  Erro ao carregar
                </div>
              )}
              
              {selectedAlerts.length > 0 && (
                <button
                  onClick={handleBulkAcknowledge}
                  className="inline-flex items-center px-3 py-2 border border-transparent text-sm font-medium rounded-md text-yellow-700 bg-yellow-100 hover:bg-yellow-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-yellow-500"
                >
                  <svg className="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  Reconhecer {selectedAlerts.length} selecionados
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Operation Selector */}
        <div className="mb-6">
          <OperationSelector
            operations={operations}
            selectedOperationId={selectedOperationId}
            onSelectOperation={handleSelectOperation}
            loading={operationsLoading}
          />
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="h-10 w-10 rounded-full bg-red-100 flex items-center justify-center">
                  <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Novos</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {alerts.filter(a => a.status === AlertEventStatus.NEW).length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="h-10 w-10 rounded-full bg-yellow-100 flex items-center justify-center">
                  <svg className="h-6 w-6 text-yellow-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Reconhecidos</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {alerts.filter(a => a.status === AlertEventStatus.ACKNOWLEDGED).length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                  <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Resolvidos</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {alerts.filter(a => a.status === AlertEventStatus.RESOLVED).length}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
            <div className="flex items-center">
              <div className="flex-shrink-0">
                <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                  <svg className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                  </svg>
                </div>
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Total</p>
                <p className="text-2xl font-semibold text-gray-900">{pagination?.total || 0}</p>
              </div>
            </div>
          </div>
        </div>

        {selectedOperationId ? (
          <div className="space-y-6">
            {/* Filters */}
            <AlertsFilters
              filter={filter}
              onFilterChange={applyFilter}
              onReset={resetFilters}
              resultCount={filteredAlerts.length}
              totalCount={pagination?.total || 0}
            />

            {/* Content */}
            {filteredAlerts.length === 0 ? (
              <AlertsEmptyState
                hasFilters={hasActiveFilters}
                onClearFilters={resetFilters}
              />
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block">
                  <AlertsTable
                    alerts={paginatedAlerts}
                    loading={loading}
                    acknowledgingIds={acknowledgingIds}
                    resolvingIds={resolvingIds}
                    selectedAlerts={selectedAlerts}
                    onSelect={toggleSelection}
                    onSelectAll={selectAll}
                    onDeselectAll={deselectAll}
                    onViewDetails={handleViewDetails}
                    onAcknowledge={handleAcknowledge}
                    onResolve={handleResolve}
                  />
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden">
                  <AlertsMobileCards
                    alerts={paginatedAlerts}
                    loading={loading}
                    acknowledgingIds={acknowledgingIds}
                    resolvingIds={resolvingIds}
                    selectedAlerts={selectedAlerts}
                    onSelect={toggleSelection}
                    onViewDetails={handleViewDetails}
                    onAcknowledge={handleAcknowledge}
                    onResolve={handleResolve}
                  />
                </div>

                {/* Load More */}
                {hasMore && (
                  <div className="flex justify-center py-4">
                    <button
                      onClick={loadMore}
                      disabled={loadingMore}
                      className="inline-flex items-center px-4 py-2 border border-gray-300 shadow-sm text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50"
                    >
                      {loadingMore ? (
                        <>
                          <div className="animate-spin -ml-1 mr-2 h-4 w-4 border-b-2 border-gray-700 rounded-full"></div>
                          Carregando...
                        </>
                      ) : (
                        'Carregar mais'
                      )}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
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
                  d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                />
              </svg>
            </div>
            <h3 className="mt-4 text-lg font-medium text-gray-900">
              Selecione uma operação
            </h3>
            <p className="mt-2 text-sm text-gray-500 max-w-sm mx-auto">
              Escolha uma operação acima para visualizar e gerenciar os alertas.
            </p>
          </div>
        )}
      </main>

      {/* Detail Modal */}
      <AlertDetailModal
        isOpen={isDetailModalOpen}
        alert={selectedAlert}
        onClose={handleDetailClose}
        onAcknowledge={handleAcknowledge}
        onResolve={handleResolve}
      />

      {/* Acknowledge Modal */}
      <AcknowledgeModal
        isOpen={isAcknowledgeModalOpen}
        alert={selectedAlert}
        onConfirm={handleAcknowledgeSubmit}
        onCancel={handleAcknowledgeCancel}
        isSubmitting={isSubmitting}
      />

      {/* Resolve Modal */}
      <ResolveModal
        isOpen={isResolveModalOpen}
        alert={selectedAlert}
        onConfirm={handleResolveSubmit}
        onCancel={handleResolveCancel}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
