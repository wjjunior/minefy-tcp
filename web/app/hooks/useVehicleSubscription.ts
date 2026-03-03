'use client';

import { useEffect, useState } from 'react';
import { useSubscription } from '@apollo/client/react';
import { gql } from '@apollo/client';
import { VehiclePosition, VehicleTelemetry } from '../types/vehicle';

const VEHICLE_TELEMETRY_SUBSCRIPTION = gql`
  subscription VehicleTelemetrySubscription($vehicleId: String!) {
    vehicleTelemetry(vehicleId: $vehicleId) {
      vehicleId
      position {
        lat
        lng
        heading
        speed
        timestamp
      }
      telemetry {
        speed
        heading
        altitude
        odometer
        fuelLevel
        batteryVoltage
        engineTemp
        rpm
      }
      timestamp
    }
  }
`;

interface VehicleSubscriptionData {
  vehicleTelemetry: {
    vehicleId: string;
    position: VehiclePosition;
    telemetry: VehicleTelemetry;
    timestamp: string;
  };
}

interface UseVehicleSubscriptionReturn {
  position: VehiclePosition | null;
  telemetry: VehicleTelemetry | null;
  isConnected: boolean;
  error: Error | null;
}

/**
 * Hook to subscribe to real-time vehicle updates
 * Uses GraphQL subscriptions for live telemetry data
 */
export function useVehicleSubscription(vehicleId: string | null): UseVehicleSubscriptionReturn {
  const [position, setPosition] = useState<VehiclePosition | null>(null);
  const [telemetry, setTelemetry] = useState<VehicleTelemetry | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  const { data, error } = useSubscription<VehicleSubscriptionData>(
    VEHICLE_TELEMETRY_SUBSCRIPTION,
    {
      variables: { vehicleId },
      skip: !vehicleId,
      onData: ({ data }) => {
        if (data?.data?.vehicleTelemetry) {
          setPosition(data.data.vehicleTelemetry.position);
          setTelemetry(data.data.vehicleTelemetry.telemetry);
          setIsConnected(true);
        }
      },
      onError: () => {
        setIsConnected(false);
      },
    }
  );

  // Update connection status when subscription changes
  useEffect(() => {
    if (!vehicleId) {
      setIsConnected(false);
      setPosition(null);
      setTelemetry(null);
    }
  }, [vehicleId]);

  return {
    position,
    telemetry,
    isConnected: isConnected && !error,
    error: error || null,
  };
}
