'use client';

import { useState, useEffect, useCallback } from 'react';
import { gql } from '@apollo/client';
import { useQuery } from '@apollo/client/react';
import { PositionHistoryPoint } from '../types/vehicle';

const VEHICLE_POSITION_HISTORY_QUERY = gql`
  query VehiclePositionHistory($vehicleId: ID!, $hours: Int) {
    vehiclePositionHistory(vehicleId: $vehicleId, hours: $hours) {
      latitude
      longitude
      speed
      direction
      recordedAt
    }
  }
`;

interface VehiclePositionHistoryData {
  vehiclePositionHistory: PositionHistoryPoint[];
}

interface VehiclePositionHistoryVars {
  vehicleId: string;
  hours?: number;
}

interface UseVehiclePositionHistoryReturn {
  positions: PositionHistoryPoint[];
  isLoading: boolean;
  error: Error | null;
  refetch: () => void;
}

/**
 * Hook to fetch vehicle position history for trajectory display
 * 
 * @param vehicleId - The vehicle ID to fetch history for
 * @param hours - Number of hours to look back (default: 24)
 * @param enabled - Whether to enable the query (default: true)
 */
export function useVehiclePositionHistory(
  vehicleId: string | null,
  hours: number = 24,
  enabled: boolean = true
): UseVehiclePositionHistoryReturn {
  const [positions, setPositions] = useState<PositionHistoryPoint[]>([]);

  const { data, loading, error, refetch } = useQuery<VehiclePositionHistoryData, VehiclePositionHistoryVars>(
    VEHICLE_POSITION_HISTORY_QUERY,
    {
      variables: { 
        vehicleId: vehicleId || '', 
        hours 
      },
      skip: !vehicleId || !enabled,
      fetchPolicy: 'cache-and-network',
    }
  );

  useEffect(() => {
    if (data?.vehiclePositionHistory) {
      setPositions(data.vehiclePositionHistory);
    }
  }, [data]);

  useEffect(() => {
    if (!vehicleId) {
      setPositions([]);
    }
  }, [vehicleId]);

  const handleRefetch = useCallback(() => {
    refetch();
  }, [refetch]);

  return {
    positions,
    isLoading: loading,
    error: error || null,
    refetch: handleRefetch,
  };
}

export default useVehiclePositionHistory;
