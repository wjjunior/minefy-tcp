'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Geofence, GeofenceType } from '../../types/geofence';

// Fix Leaflet default icons
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
  iconUrl: icon.src || icon.toString(),
  shadowUrl: iconShadow.src || iconShadow.toString(),
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

interface MiniMapProps {
  center: [number, number];
  zoom: number;
  geofence: Geofence;
  color: string;
}

export function MiniMap({ center, zoom, geofence, color }: MiniMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.Layer | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // Initialize map
    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      attributionControl: false,
    });

    // Add tile layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update center/zoom when props change
  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setView(center, zoom);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update layer when geofence or color changes
  useEffect(() => {
    if (!mapRef.current) return;

    // Remove previous layer
    if (layerRef.current) {
      layerRef.current.removeFrom(mapRef.current);
    }

    // Create new layer based on geofence type
    const layer = createGeofenceLayer(geofence, color);
    if (layer) {
      layer.addTo(mapRef.current);
      layerRef.current = layer;

      // Fit bounds to layer
      const bounds = getLayerBounds(layer);
      if (bounds) {
        mapRef.current.fitBounds(bounds, { padding: [20, 20] });
      }
    }
  }, [geofence, color]);

  return (
    <div
      ref={containerRef}
      className="h-64 w-full bg-gray-100"
      style={{ minHeight: '256px' }}
    />
  );
}

function createGeofenceLayer(geofence: Geofence, color: string): L.Layer | null {
  const fillColor = `${color}4D`; // 30% opacity

  if (geofence.type === GeofenceType.POLYGON) {
    const coords = geofence.geometry.coordinates as number[][][];
    if (!coords || !coords[0]) return null;

    // Convert GeoJSON coordinates to Leaflet format [lat, lng]
    const latLngs = coords[0].map((point) => [point[1], point[0]] as [number, number]);

    return L.polygon(latLngs, {
      color: color,
      fillColor: fillColor,
      fillOpacity: 0.3,
      weight: 2,
    });
  } else if (geofence.type === GeofenceType.CIRCLE) {
    const coords = geofence.geometry.coordinates as number[];
    if (!coords || coords.length < 2) return null;

    // Extract radius from coordinates (stored as [lng, lat, radius] or just [lng, lat])
    const radiusValue = geofence.geometry.coordinates?.[2];
    const radius = typeof radiusValue === 'number' ? radiusValue : 100;
    const center: [number, number] = [coords[1], coords[0]];

    return L.circle(center, {
      radius,
      color: color,
      fillColor: fillColor,
      fillOpacity: 0.3,
      weight: 2,
    });
  }

  return null;
}

function getLayerBounds(layer: L.Layer): L.LatLngBounds | null {
  if (layer instanceof L.Polygon || layer instanceof L.Circle) {
    return layer.getBounds();
  }
  return null;
}
