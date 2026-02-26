'use client';

import { useEffect, useRef, useCallback } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet-draw/dist/leaflet.draw.css';
import 'leaflet-draw';
import { DrawingTool, DrawnGeometry } from '../../hooks/useDrawing';
import { GeofenceType } from '../../types/geofence';

// Extend Leaflet types to include draw control
declare module 'leaflet' {
  interface Map {
    drawControl?: L.Control.Draw;
  }
}

interface DrawingControlProps {
  activeTool: DrawingTool;
  isDrawing: boolean;
  onGeometryDrawn: (geometry: DrawnGeometry) => void;
  onDrawingStart?: () => void;
  onDrawingStop?: () => void;
  drawingLayerRef: React.MutableRefObject<L.Layer | null>;
}

/**
 * Drawing Control Component
 * Integrates Leaflet.draw with React Leaflet for geofence creation
 * Supports polygon, rectangle, and circle drawing tools
 */
export function DrawingControl({
  activeTool,
  isDrawing,
  onGeometryDrawn,
  onDrawingStart,
  onDrawingStop,
  drawingLayerRef,
}: DrawingControlProps) {
  const map = useMap();
  const drawControlRef = useRef<L.Control.Draw | null>(null);
  const featureGroupRef = useRef<L.FeatureGroup | null>(null);
  const activeHandlerRef = useRef<L.Draw.Polygon | L.Draw.Rectangle | L.Draw.Circle | null>(null);

  // Initialize feature group and draw control
  useEffect(() => {
    // Create feature group to store drawn items
    const featureGroup = new L.FeatureGroup();
    featureGroupRef.current = featureGroup;
    map.addLayer(featureGroup);

    // Configure draw control options
    const drawOptions: L.Control.DrawConstructorOptions = {
      draw: {
        polygon: {
          allowIntersection: false,
          showArea: true,
          drawError: {
            color: '#e1e100',
            message: '<strong>Erro:</strong> Forma não pode se intersectar!',
          },
          shapeOptions: {
            color: '#3B82F6',
            weight: 3,
            fillOpacity: 0.3,
          },
          metric: true,
          repeatMode: false,
        },
        rectangle: {
          showArea: true,
          shapeOptions: {
            color: '#3B82F6',
            weight: 3,
            fillOpacity: 0.3,
          },
          repeatMode: false,
        },
        circle: {
          shapeOptions: {
            color: '#3B82F6',
            weight: 3,
            fillOpacity: 0.3,
          },
          showRadius: true,
          metric: true,
          repeatMode: false,
        },
        polyline: false,
        marker: false,
        circlemarker: false,
      },
      edit: {
        featureGroup,
        edit: {
          selectedPathOptions: {
            color: '#10B981',
            weight: 4,
            fillOpacity: 0.4,
          },
        },
        remove: true,
      },
    };

    // Create and add draw control
    const drawControl = new L.Control.Draw(drawOptions);
    drawControlRef.current = drawControl;

    // Handle created event
    const handleDrawCreated = (e: L.LeafletEvent) => {
      const event = e as L.DrawEvents.Created;
      const { layer, layerType } = event;
      
      // Clear previous drawings
      featureGroup.clearLayers();
      
      // Add new layer to feature group
      featureGroup.addLayer(layer);
      drawingLayerRef.current = layer;

      let geometry: DrawnGeometry;

      if (layerType === 'polygon' || layerType === 'rectangle') {
        const polygon = layer as L.Polygon;
        const latLngs = polygon.getLatLngs() as L.LatLng[] | L.LatLng[][];
        
        // Handle nested array structure
        const coords: L.LatLng[] = Array.isArray(latLngs[0]) 
          ? (latLngs[0] as L.LatLng[])
          : (latLngs as L.LatLng[]);

        // Convert to GeoJSON format [lng, lat]
        const coordinates: number[][] = coords.map((latLng) => [
          latLng.lng,
          latLng.lat,
        ]);

        // Close the polygon by adding first point at the end if needed
        if (coordinates.length > 0) {
          const first = coordinates[0];
          const last = coordinates[coordinates.length - 1];
          if (first[0] !== last[0] || first[1] !== last[1]) {
            coordinates.push([...first]);
          }
        }

        geometry = {
          type: GeofenceType.POLYGON,
          coordinates: [coordinates],
        };
      } else if (layerType === 'circle') {
        const circle = layer as L.Circle;
        const center = circle.getLatLng();
        const radius = circle.getRadius();

        geometry = {
          type: GeofenceType.CIRCLE,
          coordinates: [center.lng, center.lat],
          radius,
        };
      } else {
        return;
      }

      onGeometryDrawn(geometry);
      onDrawingStop?.();

      // Reset cursor
      const mapContainer = map.getContainer();
      mapContainer.classList.remove('cursor-crosshair');
      mapContainer.style.cursor = '';
    };

    // Handle draw start event
    const handleDrawStart = () => {
      onDrawingStart?.();
      
      // Set crosshair cursor
      const mapContainer = map.getContainer();
      mapContainer.classList.add('cursor-crosshair');
    };

    // Handle draw stop event
    const handleDrawStop = () => {
      onDrawingStop?.();
      
      // Reset cursor
      const mapContainer = map.getContainer();
      mapContainer.classList.remove('cursor-crosshair');
      mapContainer.style.cursor = '';
    };

    // Handle edit events
    const handleEditStart = () => {
      onDrawingStart?.();
    };

    const handleEditStop = (e: L.LeafletEvent) => {
      const event = e as L.DrawEvents.Edited;
      // Get edited layers and update geometry
      const layers = event.layers;
      layers.eachLayer((layer) => {
        drawingLayerRef.current = layer;
        
        let geometry: DrawnGeometry;

        if (layer instanceof L.Polygon && !(layer instanceof L.Rectangle)) {
          const latLngs = layer.getLatLngs() as L.LatLng[] | L.LatLng[][];
          const coords: L.LatLng[] = Array.isArray(latLngs[0]) 
            ? (latLngs[0] as L.LatLng[])
            : (latLngs as L.LatLng[]);

          const coordinates: number[][] = coords.map((latLng) => [
            latLng.lng,
            latLng.lat,
          ]);

          // Close the polygon
          if (coordinates.length > 0) {
            const first = coordinates[0];
            const last = coordinates[coordinates.length - 1];
            if (first[0] !== last[0] || first[1] !== last[1]) {
              coordinates.push([...first]);
            }
          }

          geometry = {
            type: GeofenceType.POLYGON,
            coordinates: [coordinates],
          };
          onGeometryDrawn(geometry);
        } else if (layer instanceof L.Rectangle) {
          const latLngs = layer.getLatLngs() as L.LatLng[] | L.LatLng[][];
          const coords: L.LatLng[] = Array.isArray(latLngs[0]) 
            ? (latLngs[0] as L.LatLng[])
            : (latLngs as L.LatLng[]);

          const coordinates: number[][] = coords.map((latLng) => [
            latLng.lng,
            latLng.lat,
          ]);

          // Close the rectangle
          if (coordinates.length > 0) {
            const first = coordinates[0];
            const last = coordinates[coordinates.length - 1];
            if (first[0] !== last[0] || first[1] !== last[1]) {
              coordinates.push([...first]);
            }
          }

          geometry = {
            type: GeofenceType.POLYGON,
            coordinates: [coordinates],
          };
          onGeometryDrawn(geometry);
        } else if (layer instanceof L.Circle) {
          const center = layer.getLatLng();
          const radius = layer.getRadius();

          geometry = {
            type: GeofenceType.CIRCLE,
            coordinates: [center.lng, center.lat],
            radius,
          };
          onGeometryDrawn(geometry);
        }
      });
      onDrawingStop?.();
    };

    // Handle delete events
    const handleDeleteStart = () => {
      onDrawingStart?.();
    };

    const handleDeleteStop = () => {
      drawingLayerRef.current = null;
      onDrawingStop?.();
    };

    // Subscribe to events
    map.on(L.Draw.Event.CREATED, handleDrawCreated);
    map.on(L.Draw.Event.DRAWSTART, handleDrawStart);
    map.on(L.Draw.Event.DRAWSTOP, handleDrawStop);
    map.on(L.Draw.Event.EDITSTART, handleEditStart);
    map.on(L.Draw.Event.EDITED, handleEditStop);
    map.on(L.Draw.Event.DELETESTART, handleDeleteStart);
    map.on(L.Draw.Event.DELETED, handleDeleteStop);

    return () => {
      // Unsubscribe from events
      map.off(L.Draw.Event.CREATED, handleDrawCreated);
      map.off(L.Draw.Event.DRAWSTART, handleDrawStart);
      map.off(L.Draw.Event.DRAWSTOP, handleDrawStop);
      map.off(L.Draw.Event.EDITSTART, handleEditStart);
      map.off(L.Draw.Event.EDITED, handleEditStop);
      map.off(L.Draw.Event.DELETESTART, handleDeleteStart);
      map.off(L.Draw.Event.DELETED, handleDeleteStop);

      // Clean up
      if (drawControlRef.current) {
        map.removeControl(drawControlRef.current);
      }
      if (featureGroupRef.current) {
        map.removeLayer(featureGroupRef.current);
      }
    };
  }, [map, onGeometryDrawn, onDrawingStart, onDrawingStop, drawingLayerRef]);

  // Handle active tool changes
  useEffect(() => {
    if (!featureGroupRef.current) return;

    // Cancel any active drawing
    if (activeHandlerRef.current) {
      activeHandlerRef.current.disable();
      activeHandlerRef.current = null;
    }

    if (!activeTool || !isDrawing) {
      // Reset cursor
      const mapContainer = map.getContainer();
      mapContainer.classList.remove('cursor-crosshair');
      mapContainer.style.cursor = '';
      return;
    }

    // Set crosshair cursor
    const mapContainer = map.getContainer();
    mapContainer.classList.add('cursor-crosshair');

    // Start drawing with the selected tool
    const drawOptions = {
      allowIntersection: false,
      showArea: true,
      shapeOptions: {
        color: '#3B82F6',
        weight: 3,
        fillOpacity: 0.3,
      },
    };

    // Type cast to bypass incompatibility between @types/leaflet and @types/leaflet-draw
    // The map object is valid for leaflet-draw even if types don't match exactly
    const drawMap = map as L.Map;

    switch (activeTool) {
      case 'polygon':
        // @ts-expect-error - leaflet-draw expects DrawMap but L.Map works correctly at runtime
        activeHandlerRef.current = new L.Draw.Polygon(drawMap, drawOptions);
        break;
      case 'rectangle':
        // @ts-expect-error - leaflet-draw expects DrawMap but L.Map works correctly at runtime
        activeHandlerRef.current = new L.Draw.Rectangle(drawMap, {
          shapeOptions: drawOptions.shapeOptions,
          showArea: true,
        });
        break;
      case 'circle':
        // @ts-expect-error - leaflet-draw expects DrawMap but L.Map works correctly at runtime
        activeHandlerRef.current = new L.Draw.Circle(drawMap, {
          shapeOptions: drawOptions.shapeOptions,
          showRadius: true,
        });
        break;
    }

    if (activeHandlerRef.current) {
      activeHandlerRef.current.enable();
    }

    return () => {
      if (activeHandlerRef.current) {
        activeHandlerRef.current.disable();
        activeHandlerRef.current = null;
      }
    };
  }, [activeTool, isDrawing, map]);

  return null;
}
