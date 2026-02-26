'use client';

import { useState, useCallback, useRef } from 'react';
import type { Map, Layer } from 'leaflet';
import type { GeofenceType, GeofenceTriggerOn } from '../types/geofence';

export type DrawingTool = 'polygon' | 'rectangle' | 'circle' | null;

export interface DrawnGeometry {
  type: GeofenceType;
  coordinates: number[][][] | number[];
  radius?: number;
}

export interface DrawingState {
  isDrawing: boolean;
  activeTool: DrawingTool;
  drawnGeometry: DrawnGeometry | null;
}

export interface UseDrawingReturn extends DrawingState {
  startDrawing: (tool: DrawingTool) => void;
  stopDrawing: () => void;
  setDrawnGeometry: (geometry: DrawnGeometry | null) => void;
  drawingLayerRef: React.MutableRefObject<Layer | null>;
}

/**
 * Hook to manage drawing state for geofences
 * Handles drawing mode, tool selection, and geometry capture
 */
export function useDrawing(): UseDrawingReturn {
  const [isDrawing, setIsDrawing] = useState(false);
  const [activeTool, setActiveTool] = useState<DrawingTool>(null);
  const [drawnGeometry, setDrawnGeometry] = useState<DrawnGeometry | null>(null);
  const drawingLayerRef = useRef<Layer | null>(null);

  const startDrawing = useCallback((tool: DrawingTool) => {
    setActiveTool(tool);
    setIsDrawing(true);
    setDrawnGeometry(null);
  }, []);

  const stopDrawing = useCallback(() => {
    setIsDrawing(false);
    setActiveTool(null);
    // Don't clear drawnGeometry here - it's needed for the form
  }, []);

  const handleSetDrawnGeometry = useCallback((geometry: DrawnGeometry | null) => {
    setDrawnGeometry(geometry);
    if (geometry) {
      setIsDrawing(false);
      setActiveTool(null);
    }
  }, []);

  return {
    isDrawing,
    activeTool,
    drawnGeometry,
    startDrawing,
    stopDrawing,
    setDrawnGeometry: handleSetDrawnGeometry,
    drawingLayerRef,
  };
}
