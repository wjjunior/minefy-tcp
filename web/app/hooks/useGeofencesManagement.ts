'use client';

import { useState, useMemo, useCallback } from 'react';
import { useQuery, useMutation, useSubscription } from '@apollo/client/react/index.js';
import { gql } from '@apollo/client';
import { Geofence, GeofenceType, GeofenceStatus } from '../types/geofence';

const GET_GEOFENCES_BY_OPERATION = gql`
  query GetGeofencesByOperation($operationId: ID!, $filter: GeofenceFilterInput) {
    geofencesByOperation(operationId: $operationId, filter: $filter) {
      id
      operationId
      name
      type
      geometry {
        type
        coordinates
      }
      color
      triggerOn
      activeHours {
        days
        startTime
        endTime
      }
      vehicleIds
      status
      createdAt
      updatedAt
    }
  }
`;

const UPDATE_GEOFENCE_STATUS = gql`
  mutation UpdateGeofenceStatus($id: ID!, $status: GeofenceStatus!) {
    updateGeofenceStatus(id: $id, status: $status) {
      id
      status
      updatedAt
    }
  }
`;

const GEOFENCE_STATUS_UPDATED_SUBSCRIPTION = gql`
  subscription OnGeofenceStatusUpdated($operationId: ID!) {
    geofenceStatusUpdated(operationId: $operationId) {
      id
      status
    }
  }
`;

export interface GeofenceFilter {
  search?: string;
  type?: GeofenceType | null;
  status?: GeofenceStatus | null;
}

interface GetGeofencesByOperationData {
  geofencesByOperation: Geofence[];
}

interface GetGeofencesByOperationVars {
  operationId: string;
  filter?: {
    search?: string;
    type?: GeofenceType;
    status?: GeofenceStatus;
  };
}

interface UseGeofencesManagementOptions {
  operationId: string | null;
  pageSize?: number;
}

interface UseGeofencesManagementReturn {
  // Data
  geofences: Geofence[];
  filteredGeofences: Geofence[];
  paginatedGeofences: Geofence[];
  activeCount: number;
  
  // Pagination
  currentPage: number;
  totalPages: number;
  pageSize: number;
  setCurrentPage: (page: number) => void;
  
  // Filters
  filter: GeofenceFilter;
  setFilter: (filter: GeofenceFilter) => void;
  applyFilter: (newFilter: Partial<GeofenceFilter>) => void;
  resetFilters: () => void;
  
  // Actions
  toggleStatus: (id: string, currentStatus: GeofenceStatus) => Promise<void>;
  
  // Loading states
  loading: boolean;
  togglingId: string | null;
  error: Error | null | undefined;
  
  // Refetch
  refetch: () => void;
}

export function useGeofencesManagement(
  options: UseGeofencesManagementOptions
): UseGeofencesManagementReturn {
  const { operationId, pageSize = 20 } = options;
  
  const [currentPage, setCurrentPage] = useState(1);
  const [filter, setFilterState] = useState<GeofenceFilter>({
    search: '',
    type: null,
    status: null,
  });
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Query for geofences
  const { data, loading, error, refetch } = useQuery<
    GetGeofencesByOperationData,
    GetGeofencesByOperationVars
  >(
    GET_GEOFENCES_BY_OPERATION,
    {
      variables: {
        operationId: operationId || '',
        filter: {
          search: filter.search || undefined,
          type: filter.type || undefined,
          status: filter.status || undefined,
        },
      },
      skip: !operationId,
      pollInterval: 30000,
    }
  );

  // Mutation for toggling status
  const [updateStatusMutation] = useMutation(UPDATE_GEOFENCE_STATUS);

  // Subscription for real-time status updates
  useSubscription(GEOFENCE_STATUS_UPDATED_SUBSCRIPTION, {
    variables: { operationId: operationId || '' },
    skip: !operationId,
    onData: () => {
      refetch();
    },
  });

  const geofences = useMemo(() => data?.geofencesByOperation || [], [data]);

  // Client-side filtering (fallback if server-side filtering is not available)
  const filteredGeofences = useMemo(() => {
    let result = [...geofences];

    if (filter.search) {
      const searchLower = filter.search.toLowerCase();
      result = result.filter(
        (g) =>
          g.name.toLowerCase().includes(searchLower)
      );
    }

    if (filter.type) {
      result = result.filter((g) => g.type === filter.type);
    }

    if (filter.status) {
      result = result.filter((g) => g.status === filter.status);
    }

    return result;
  }, [geofences, filter]);

  // Pagination
  const totalPages = Math.ceil(filteredGeofences.length / pageSize);
  const paginatedGeofences = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredGeofences.slice(start, start + pageSize);
  }, [filteredGeofences, currentPage, pageSize]);

  // Active count
  const activeCount = useMemo(
    () => geofences.filter((g) => g.status === GeofenceStatus.ACTIVE).length,
    [geofences]
  );

  // Filter actions
  const setFilter = useCallback((newFilter: GeofenceFilter) => {
    setFilterState(newFilter);
    setCurrentPage(1); // Reset to first page when filter changes
  }, []);

  const applyFilter = useCallback((newFilter: Partial<GeofenceFilter>) => {
    setFilterState((prev) => ({ ...prev, ...newFilter }));
    setCurrentPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setFilterState({
      search: '',
      type: null,
      status: null,
    });
    setCurrentPage(1);
  }, []);

  // Toggle status action
  const toggleStatus = useCallback(
    async (id: string, currentStatus: GeofenceStatus) => {
      setTogglingId(id);
      try {
        const newStatus =
          currentStatus === GeofenceStatus.ACTIVE
            ? GeofenceStatus.INACTIVE
            : GeofenceStatus.ACTIVE;
        
        await updateStatusMutation({
          variables: { id, status: newStatus },
        });
        
        // Optimistic update or refetch
        refetch();
      } catch (err) {
        console.error('Error toggling status:', err);
        throw err;
      } finally {
        setTogglingId(null);
      }
    },
    [updateStatusMutation, refetch]
  );

  return {
    geofences,
    filteredGeofences,
    paginatedGeofences,
    activeCount,
    currentPage,
    totalPages,
    pageSize,
    setCurrentPage,
    filter,
    setFilter,
    applyFilter,
    resetFilters,
    toggleStatus,
    loading,
    togglingId,
    error,
    refetch,
  };
}
