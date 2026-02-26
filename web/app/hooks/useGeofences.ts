'use client';

import { useQuery, useSubscription } from '@apollo/client/react/index.js';
import { GET_GEOFENCES, GEOFENCE_CREATED_SUBSCRIPTION, GEOFENCE_UPDATED_SUBSCRIPTION } from '../lib/graphql/queries';
import { Geofence } from '../types/geofence';

interface GetGeofencesData {
  geofences: Geofence[];
}

interface GetGeofencesVars {
  operationId: string;
}

export function useGeofences(operationId: string | null) {
  const { data, loading, error, refetch } = useQuery<GetGeofencesData, GetGeofencesVars>(
    GET_GEOFENCES,
    {
      variables: { operationId: operationId || '' },
      skip: !operationId,
      pollInterval: 30000, // Auto-refresh every 30 seconds as fallback
    }
  );

  // Subscribe to real-time updates (if subscriptions are available)
  useSubscription(GEOFENCE_CREATED_SUBSCRIPTION, {
    variables: { operationId: operationId || '' },
    skip: !operationId,
    onData: () => {
      refetch();
    },
  });

  useSubscription(GEOFENCE_UPDATED_SUBSCRIPTION, {
    variables: { operationId: operationId || '' },
    skip: !operationId,
    onData: () => {
      refetch();
    },
  });

  return {
    geofences: data?.geofences || [],
    loading,
    error,
    refetch,
  };
}
