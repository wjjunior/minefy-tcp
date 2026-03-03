'use client';

import { useState, useEffect, useCallback } from 'react';
import { useQuery, useSubscription } from '@apollo/client/react';
import {
  GET_TELEMETRY_HISTORY,
  GET_LAST_TELEMETRY,
  TELEMETRY_UPDATE_SUBSCRIPTION,
} from '../lib/graphql/telemetry-queries';

/**
 * Telemetry data structure from GraphQL
 */
export interface TelemetryData {
  id: string;
  deviceId: number;
  recordedAt: string;
  receivedAt?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  speed?: number | null;
  direction?: number | null;
  elevation?: number | null;
  fuelLevel?: number | null;
  coolantTemp?: number | null;
  engineRpm?: number | null;
  fuelUsed?: number | null;
  mileage?: number | null;
  gpsValid?: boolean | null;
  satellites?: number | null;
}

/**
 * Aggregated telemetry metrics
 */
export interface TelemetryMetrics {
  avgSpeed: number;
  maxSpeed: number;
  avgTemperature: number;
  maxTemperature: number;
  totalDistance: number;
  fuelConsumed: number;
  engineHours: number;
  dataPoints: number;
}

export interface UseTelemetryHistoryReturn {
  telemetry: TelemetryData[];
  metrics: TelemetryMetrics | null;
  loading: boolean;
  error: Error | null;
  refetch: () => void;
}

/**
 * Hook to fetch telemetry history for a device
 * Returns historical data and calculated metrics
 */
export function useTelemetryHistory(
  deviceId: string | null,
  from: Date,
  to: Date
): UseTelemetryHistoryReturn {
  const { data, loading, error, refetch } = useQuery<{ telemetryHistory: TelemetryData[] }>(
    GET_TELEMETRY_HISTORY,
    {
      variables: { deviceId, from, to },
      skip: !deviceId,
      pollInterval: 30000, // Poll every 30 seconds
    }
  );

  const telemetry = data?.telemetryHistory || [];

  // Calculate metrics from telemetry data
  const metrics = useCallback((): TelemetryMetrics | null => {
    if (telemetry.length === 0) return null;

    const speeds = telemetry.map(t => t.speed).filter((s): s is number => s != null);
    const temps = telemetry.map(t => t.coolantTemp).filter((t): t is number => t != null);
    const distances = telemetry.map(t => t.mileage).filter((m): m is number => m != null);
    const fuels = telemetry.map(t => t.fuelUsed).filter((f): f is number => f != null);

    const avgSpeed = speeds.length > 0 
      ? speeds.reduce((a, b) => a + b, 0) / speeds.length 
      : 0;
    const maxSpeed = speeds.length > 0 ? Math.max(...speeds) : 0;

    const avgTemperature = temps.length > 0
      ? temps.reduce((a, b) => a + b, 0) / temps.length
      : 0;
    const maxTemperature = temps.length > 0 ? Math.max(...temps) : 0;

    const totalDistance = distances.length > 1
      ? Math.max(...distances) - Math.min(...distances)
      : 0;

    const fuelConsumed = fuels.length > 1
      ? Math.max(...fuels) - Math.min(...fuels)
      : 0;

    // Estimate engine hours based on data frequency (assuming ~1 point per minute when running)
    const engineHours = telemetry.length / 60;

    return {
      avgSpeed: Math.round(avgSpeed * 10) / 10,
      maxSpeed: Math.round(maxSpeed * 10) / 10,
      avgTemperature: Math.round(avgTemperature * 10) / 10,
      maxTemperature: Math.round(maxTemperature * 10) / 10,
      totalDistance: Math.round(totalDistance * 100) / 100,
      fuelConsumed: Math.round(fuelConsumed * 100) / 100,
      engineHours: Math.round(engineHours * 10) / 10,
      dataPoints: telemetry.length,
    };
  }, [telemetry]);

  return {
    telemetry,
    metrics: metrics(),
    loading,
    error: error || null,
    refetch,
  };
}

export interface UseRealtimeTelemetryReturn {
  telemetry: TelemetryData | null;
  isConnected: boolean;
  error: Error | null;
}

/**
 * Hook to subscribe to real-time telemetry updates
 * Uses GraphQL subscriptions for live data
 */
export function useRealtimeTelemetry(
  operationId: string | null
): UseRealtimeTelemetryReturn {
  const [telemetry, setTelemetry] = useState<TelemetryData | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  const { data, error } = useSubscription<{ telemetryUpdate: TelemetryData }>(
    TELEMETRY_UPDATE_SUBSCRIPTION,
    {
      variables: { operationId },
      skip: !operationId,
      onData: ({ data }) => {
        if (data?.data?.telemetryUpdate) {
          setTelemetry(data.data.telemetryUpdate);
          setIsConnected(true);
        }
      },
      onError: () => {
        setIsConnected(false);
      },
    }
  );

  // Update connection status
  useEffect(() => {
    if (!operationId) {
      setIsConnected(false);
      setTelemetry(null);
    }
  }, [operationId]);

  return {
    telemetry,
    isConnected: isConnected && !error,
    error: error || null,
  };
}

export interface UseDeviceTelemetryReturn {
  telemetry: TelemetryData | null;
  loading: boolean;
  error: Error | null;
  refetch: () => void;
}

/**
 * Hook to get the last telemetry for a specific device
 * Used for single vehicle monitoring
 */
export function useDeviceTelemetry(
  deviceId: string | null
): UseDeviceTelemetryReturn {
  const { data, loading, error, refetch } = useQuery<{ lastTelemetry: TelemetryData }>(
    GET_LAST_TELEMETRY,
    {
      variables: { deviceId },
      skip: !deviceId,
      pollInterval: 10000, // Poll every 10 seconds
    }
  );

  return {
    telemetry: data?.lastTelemetry || null,
    loading,
    error: error || null,
    refetch,
  };
}
