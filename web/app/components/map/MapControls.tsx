'use client';

import { useEffect, useCallback } from 'react';
import { useMap } from 'react-leaflet';

interface MapControlsProps {
  onFullscreenToggle: () => void;
  onResetView: () => void;
  isFullscreen: boolean;
}

/**
 * Custom Zoom Control Component
 */
function ZoomControl() {
  const map = useMap();

  const handleZoomIn = useCallback(() => {
    map.zoomIn();
  }, [map]);

  const handleZoomOut = useCallback(() => {
    map.zoomOut();
  }, [map]);

  return (
    <div className="leaflet-control leaflet-bar bg-white rounded-lg shadow-lg overflow-hidden">
      <button
        onClick={handleZoomIn}
        className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 transition-colors border-b border-gray-200"
        title="Aumentar zoom"
        aria-label="Aumentar zoom"
      >
        <svg className="w-5 h-5 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      </button>
      <button
        onClick={handleZoomOut}
        className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 transition-colors"
        title="Diminuir zoom"
        aria-label="Diminuir zoom"
      >
        <svg className="w-5 h-5 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
        </svg>
      </button>
    </div>
  );
}

/**
 * Fullscreen Control Component
 */
function FullscreenControl({ 
  onToggle, 
  isFullscreen 
}: { 
  onToggle: () => void; 
  isFullscreen: boolean;
}) {
  return (
    <div className="leaflet-control leaflet-bar bg-white rounded-lg shadow-lg overflow-hidden ml-2">
      <button
        onClick={onToggle}
        className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 transition-colors"
        title={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
        aria-label={isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'}
      >
        {isFullscreen ? (
          <svg className="w-5 h-5 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-5 h-5 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
          </svg>
        )}
      </button>
    </div>
  );
}

/**
 * Reset View Control Component
 */
function ResetViewControl({ onReset }: { onReset: () => void }) {
  return (
    <div className="leaflet-control leaflet-bar bg-white rounded-lg shadow-lg overflow-hidden ml-2">
      <button
        onClick={onReset}
        className="w-10 h-10 flex items-center justify-center hover:bg-gray-100 transition-colors"
        title="Resetar visualização"
        aria-label="Resetar visualização"
      >
        <svg className="w-5 h-5 text-gray-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      </button>
    </div>
  );
}

/**
 * Map Controls Component
 * Combines zoom, fullscreen and reset controls
 */
export function MapControls({
  onFullscreenToggle,
  onResetView,
  isFullscreen,
}: MapControlsProps) {
  const map = useMap();

  // Handle fullscreen with ESC key
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!document.fullscreenElement;
      if (isCurrentlyFullscreen !== isFullscreen) {
        onFullscreenToggle();
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, [isFullscreen, onFullscreenToggle]);

  // Apply fullscreen to map container
  useEffect(() => {
    const container = map.getContainer();
    
    if (isFullscreen) {
      if (container.requestFullscreen) {
        container.requestFullscreen().catch(() => {
          // Fallback: use CSS fullscreen class
          container.classList.add('fullscreen-map');
        });
      }
    } else {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      container.classList.remove('fullscreen-map');
    }
  }, [isFullscreen, map]);

  return (
    <div className="leaflet-top leaflet-left" style={{ marginTop: '10px', marginLeft: '10px' }}>
      <div className="flex">
        <ZoomControl />
        <FullscreenControl onToggle={onFullscreenToggle} isFullscreen={isFullscreen} />
        <ResetViewControl onReset={onResetView} />
      </div>
    </div>
  );
}
