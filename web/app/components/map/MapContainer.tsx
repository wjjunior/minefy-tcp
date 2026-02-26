'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Geofence } from '../../types/geofence';
import 'leaflet/dist/leaflet.css';

// Dynamic import to avoid SSR issues with Leaflet
const LeafletMap = dynamic(() => import('./LeafletMap'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-gray-100">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
    </div>
  ),
});

interface MapContainerProps {
  geofences: Geofence[];
  selectedOperationId: string | null;
  geofencesVisible: boolean;
  center?: [number, number];
  zoom?: number;
}

/**
 * Map Container Component
 * Handles dynamic loading of Leaflet and manages map state
 */
export function MapContainer({
  geofences,
  selectedOperationId,
  geofencesVisible,
  center = [-19.9167, -43.9345], // Belo Horizonte, MG (default)
  zoom = 12,
}: MapContainerProps) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gray-100">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <LeafletMap
      geofences={geofences}
      selectedOperationId={selectedOperationId}
      geofencesVisible={geofencesVisible}
      center={center}
      zoom={zoom}
    />
  );
}
