'use client';

import { useState, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@apollo/client/react';
import {
  GeofencesTable,
  GeofencesFilters,
  GeofencesPagination,
  GeofencesEmptyState,
  GeofencesMobileCards,
  DeleteConfirmDialog,
  GeofenceEditModal,
  GeofenceEditFormData,
} from './components';
import { useGeofencesManagement, useCreateGeofence } from '../hooks';
import { Geofence, GeofenceStatus } from '../types/geofence';
import { OperationSelector } from '../components/ui/OperationSelector';
import { GET_MY_OPERATIONS } from '../lib/graphql';

/**
 * Geofences Management Page
 * MNY-93: Tela de Gestão de Geocercas
 * 
 * Features:
 * - Table with columns: Name, Type, Trigger, Status, Actions
 * - Filters: search by name, type, status
 * - New Geofence button redirects to map with drawing
 * - Edit action: modal with form + mini-map
 * - Delete action: confirmation + mutation
 * - Inline toggle active/inactive
 * - Active geofences counter per operation
 * - Empty state
 * - Pagination (20 per page)
 * - Responsive (mobile: cards instead of table)
 */
export default function GeofencesPage() {
  const router = useRouter();
  const [selectedOperationId, setSelectedOperationId] = useState<string | null>(null);

  const { data: operationsData, loading: operationsLoading } = useQuery<{ operations: { id: string; name: string }[] }>(GET_MY_OPERATIONS);
  const operations = operationsData?.operations ?? [];

  // Modal states
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [selectedGeofence, setSelectedGeofence] = useState<Geofence | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Hooks
  const {
    geofences,
    filteredGeofences,
    paginatedGeofences,
    activeCount,
    currentPage,
    totalPages,
    filter,
    applyFilter,
    resetFilters,
    setCurrentPage,
    toggleStatus,
    loading,
    togglingId,
    error,
    refetch,
  } = useGeofencesManagement({
    operationId: selectedOperationId,
    pageSize: 20,
  });

  const { updateGeofence, deleteGeofence } = useCreateGeofence();

  // Auto-refresh every 30 seconds
  useEffect(() => {
    if (!selectedOperationId) return;

    const intervalId = setInterval(() => {
      refetch();
    }, 30000);

    return () => clearInterval(intervalId);
  }, [selectedOperationId, refetch]);

  // Handle operation selection
  const handleSelectOperation = useCallback((operationId: string) => {
    setSelectedOperationId(operationId);
    setCurrentPage(1);
  }, [setCurrentPage]);

  // Handle edit
  const handleEdit = useCallback((geofence: Geofence) => {
    setSelectedGeofence(geofence);
    setIsEditModalOpen(true);
  }, []);

  // Handle edit submit
  const handleEditSubmit = useCallback(async (id: string, data: GeofenceEditFormData) => {
    setIsSubmitting(true);
    try {
      await updateGeofence(id, {
        name: data.name,
        triggerOn: data.triggerOn,
        status: data.status,
        color: data.color,
      });
      setIsEditModalOpen(false);
      setSelectedGeofence(null);
      refetch();
    } catch (err) {
      console.error('Error updating geofence:', err);
      alert('Erro ao atualizar geocerca. Tente novamente.');
    } finally {
      setIsSubmitting(false);
    }
  }, [updateGeofence, refetch]);

  // Handle edit cancel
  const handleEditCancel = useCallback(() => {
    setIsEditModalOpen(false);
    setSelectedGeofence(null);
  }, []);

  // Handle delete
  const handleDelete = useCallback((geofence: Geofence) => {
    setSelectedGeofence(geofence);
    setIsDeleteDialogOpen(true);
  }, []);

  // Handle delete confirm
  const handleDeleteConfirm = useCallback(async () => {
    if (!selectedGeofence) return;
    
    setIsDeleting(true);
    try {
      await deleteGeofence(String(selectedGeofence.id));
      setIsDeleteDialogOpen(false);
      setSelectedGeofence(null);
      refetch();
    } catch (err) {
      console.error('Error deleting geofence:', err);
      alert('Erro ao deletar geocerca. Tente novamente.');
    } finally {
      setIsDeleting(false);
    }
  }, [selectedGeofence, deleteGeofence, refetch]);

  // Handle delete cancel
  const handleDeleteCancel = useCallback(() => {
    setIsDeleteDialogOpen(false);
    setSelectedGeofence(null);
  }, []);

  // Handle toggle status
  const handleToggleStatus = useCallback(async (id: string, currentStatus: GeofenceStatus) => {
    try {
      await toggleStatus(id, currentStatus);
    } catch (err) {
      console.error('Error toggling status:', err);
      alert('Erro ao alterar status. Tente novamente.');
    }
  }, [toggleStatus]);

  const hasActiveFilters = Boolean(
    filter.search || filter.type !== null || filter.status !== null
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between h-auto sm:h-16 py-4 sm:py-0 gap-4">
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold text-gray-900">
                Gestão de Geocercas
              </h1>
              {selectedOperationId && (
                <>
                  <span className="text-gray-400 hidden sm:inline">|</span>
                  <span className="text-sm text-gray-600">
                    {activeCount} ativas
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
              
              <Link
                href={selectedOperationId ? `/dashboard?operation=${selectedOperationId}&draw=true` : '/dashboard'}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={(e) => {
                  if (!selectedOperationId) {
                    e.preventDefault();
                    alert('Selecione uma operação primeiro');
                  }
                }}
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

        {selectedOperationId ? (
          <div className="space-y-6">
            {/* Filters */}
            <GeofencesFilters
              filter={filter}
              onFilterChange={applyFilter}
              onReset={resetFilters}
              resultCount={filteredGeofences.length}
              totalCount={geofences.length}
            />

            {/* Active Geofences Counter Card */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                      <svg
                        className="h-6 w-6 text-green-600"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                      </svg>
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">Geocercas Ativas</p>
                    <p className="text-2xl font-semibold text-gray-900">{activeCount}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
                      <svg
                        className="h-6 w-6 text-blue-600"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                      </svg>
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">Total</p>
                    <p className="text-2xl font-semibold text-gray-900">{geofences.length}</p>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                <div className="flex items-center">
                  <div className="flex-shrink-0">
                    <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center">
                      <svg
                        className="h-6 w-6 text-purple-600"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                        />
                      </svg>
                    </div>
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">Operação</p>
                    <p className="text-lg font-semibold text-gray-900 truncate max-w-[150px]">
                      {operations.find(op => op.id === selectedOperationId)?.name || 'Selecionada'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Content */}
            {filteredGeofences.length === 0 ? (
              <GeofencesEmptyState
                hasFilters={hasActiveFilters}
                onClearFilters={resetFilters}
                operationId={selectedOperationId}
              />
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block">
                  <GeofencesTable
                    geofences={paginatedGeofences}
                    loading={loading}
                    togglingId={togglingId}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    onToggleStatus={handleToggleStatus}
                  />
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden">
                  <GeofencesMobileCards
                    geofences={paginatedGeofences}
                    loading={loading}
                    togglingId={togglingId}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                    onToggleStatus={handleToggleStatus}
                  />
                </div>

                {/* Pagination */}
                <GeofencesPagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  onPageChange={setCurrentPage}
                />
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
              Escolha uma operação acima para visualizar e gerenciar as geocercas cadastradas.
            </p>
          </div>
        )}
      </main>

      {/* Edit Modal */}
      <GeofenceEditModal
        isOpen={isEditModalOpen}
        geofence={selectedGeofence}
        onSubmit={handleEditSubmit}
        onCancel={handleEditCancel}
        isSubmitting={isSubmitting}
      />

      {/* Delete Confirm Dialog */}
      <DeleteConfirmDialog
        isOpen={isDeleteDialogOpen}
        geofence={selectedGeofence}
        onConfirm={handleDeleteConfirm}
        onCancel={handleDeleteCancel}
        isDeleting={isDeleting}
      />
    </div>
  );
}
