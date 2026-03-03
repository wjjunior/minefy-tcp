'use client';

import { useMemo } from 'react';
import { useQuery } from '@apollo/client/react/index.js';
import { gql } from '@apollo/client';

export interface Vehicle {
  id: string;
  name: string;
  plate?: string;
  operationId: string;
}

const GET_VEHICLES = gql`
  query GetVehicles($filter: VehicleFilter, $pagination: PaginationInput) {
    vehicles(filter: $filter, pagination: $pagination) {
      items {
        id
        name
        plate
        operationId
      }
    }
  }
`;

interface UseVehiclesOptions {
  operationId?: string | null;
}

export function useVehicles(options: UseVehiclesOptions = {}) {
  const { operationId } = options;

  const { data, loading, error, refetch } = useQuery<{
    vehicles: { items: Vehicle[] };
  }>(GET_VEHICLES, {
    variables: {
      filter: operationId ? { operationId } : undefined,
      pagination: { limit: 1000 },
    },
    skip: !operationId,
  });

  const vehicles = useMemo(() => data?.vehicles?.items || [], [data]);

  return {
    vehicles,
    loading,
    error,
    refetch,
  };
}
