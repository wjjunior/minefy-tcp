'use client';

import { useState, useMemo, useCallback } from 'react';
import { useQuery, useMutation } from '@apollo/client/react/index.js';
import { gql } from '@apollo/client';
import { Geofence, GeofenceType, GeofenceStatus } from '../types/geofence';

/**
 * Query: Get all geofences for an operation
 * Matches schema: geofences(operationId: ID!): [Geofence!]!
 */
const GET_GEOFENCES = gql`
  query GetGeofences($operationId: ID!) {
    geofences(operationId: $operationId) {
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

/**
 * Mutation: Update geofence (used for toggling status)
 * Matches schema: updateGeofence(id: ID!, input: UpdateGeofenceInput!): Geofence!
 */
const UPDATE_GEOFENCE = gql`
  mutation UpdateGeofence($id: ID!, $input: UpdateGeofenceInput!) {
    updateGeofence(id: $id, input: $input) {
      id
      status
      updatedAt
    }
  }
`;

export interface GeofenceFilter {
  search?: string;
  type?: GeofenceType | null;
  status?: GeofenceStatus | null;
}

interface GetGeofencesData {
  geofences: Geofence[];
}

interface GetGeofencesVars {
  operationId: string;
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
    GetGeofencesData,
    GetGeofencesVars
  >(
    GET_GEOFENCES,
    {
      variables: {
        operationId: operationId || '',
      },
      skip: !operationId,
      pollInterval: 30000,
    }
  );

  // Mutation for toggling status (uses updateGeofence with status input)
  const [updateMutation] = useMutation(UPDATE_GEOFENCE);

  const geofences = useMemo(() => data?.geofences || [], [data]);

  // Client-side filtering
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

  // Toggle status action using updateGeofence mutation
  const toggleStatus = useCallback(
    async (id: string, currentStatus: GeofenceStatus) => {
      setTogglingId(id);
      try {
        const newStatus =
          currentStatus === GeofenceStatus.ACTIVE
            ? GeofenceStatus.INACTIVE
            : GeofenceStatus.ACTIVE;

        await updateMutation({
          variables: {
            id,
            input: { status: newStatus },
          },
        });

        // Refetch to update the list
        refetch();
      } catch (err) {
        console.error('Error toggling status:', err);
        throw err;
      } finally {
        setTogglingId(null);
      }
    },
    [updateMutation, refetch]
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
