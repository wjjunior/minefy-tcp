'use client';

import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react/index.js';
import { gql } from '@apollo/client';

interface Geofence {
  id: string;
  name: string;
  operationId: string;
}

const GET_GEOFENCES = gql`
  query GetGeofences($filter: GeofenceFilter) {
    geofences(filter: $filter) {
      items {
        id
        name
        operationId
      }
    }
  }
`;

interface UseGeofencesOptions {
  operationId?: string | null;
}

export function useGeofences(options: UseGeofencesOptions = {}) {
  const { operationId } = options;

  const { data, loading, error, refetch } = useQuery<{
    geofences: { items: Geofence[] };
  }>(GET_GEOFENCES, {
    variables: {
      filter: operationId ? { operationId } : undefined,
    },
    skip: !operationId,
  });

  const geofences = useMemo(() => data?.geofences?.items || [], [data]);

  return {
    geofences,
    loading,
    error,
    refetch,
  };
}
