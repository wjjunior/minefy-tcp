'use client';

import { DrawingTool } from '../../hooks/useDrawing';

interface DrawingToolsProps {
  activeTool: DrawingTool;
  isDrawing: boolean;
  onToolSelect: (tool: DrawingTool) => void;
  onNewGeofence: () => void;
  disabled?: boolean;
}

type ToolConfig = {
  id: DrawingTool;
  label: string;
  icon: React.ReactNode;
  description: string;
};

const DRAWING_TOOLS: ToolConfig[] = [
  {
    id: 'polygon',
    label: 'Polígono',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4l-8 4.5v7L12 20l8-4.5v-7L12 4z" />
      </svg>
    ),
    description: 'Desenhe uma área livre',
  },
  {
    id: 'rectangle',
    label: 'Retângulo',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <rect x="3" y="5" width="18" height="14" rx="2" strokeWidth={2} />
      </svg>
    ),
    description: 'Desenhe um retângulo',
  },
  {
    id: 'circle',
    label: 'Círculo',
    icon: (
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <circle cx="12" cy="12" r="9" strokeWidth={2} />
      </svg>
    ),
    description: 'Desenhe um círculo',
  },
];

/**
 * Drawing Tools Component
 * Toolbar for selecting drawing tools and creating new geofences
 * Mobile-friendly with touch support
 */
export function DrawingTools({
  activeTool,
  isDrawing,
  onToolSelect,
  onNewGeofence,
  disabled = false,
}: DrawingToolsProps) {
  const handleToolClick = (tool: DrawingTool) => {
    if (disabled) return;
    
    if (activeTool === tool) {
      // Deselect if already active
      onToolSelect(null);
    } else {
      onToolSelect(tool);
    }
  };

  const handleCancel = () => {
    onToolSelect(null);
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-gray-800 text-sm uppercase tracking-wide">
          Ferramentas
        </h3>
        {isDrawing && (
          <span className="text-xs px-2 py-1 bg-blue-100 text-blue-800 rounded-full animate-pulse">
            Desenhando...
          </span>
        )}
      </div>

      {/* New Geofence Button */}
      {!isDrawing && (
        <button
          onClick={onNewGeofence}
          disabled={disabled}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Nova Geocerca
        </button>
      )}

      {/* Drawing Tools */}
      {isDrawing && (
        <div className="space-y-2">
          <p className="text-xs text-gray-500">
            Clique no mapa para começar a desenhar
          </p>

          <div className="grid grid-cols-3 gap-2">
            {DRAWING_TOOLS.map((tool) => (
              <button
                key={tool.id}
                onClick={() => handleToolClick(tool.id)}
                className={`flex flex-col items-center p-3 rounded-lg border-2 transition-all ${
                  activeTool === tool.id
                    ? 'border-blue-500 bg-blue-50 text-blue-700'
                    : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50 text-gray-700'
                }`}
                title={tool.description}
              >
                {tool.icon}
                <span className="mt-1 text-xs font-medium">{tool.label}</span>
              </button>
            ))}
          </div>

          {/* Cancel Button */}
          <button
            onClick={handleCancel}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-gray-500 transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            Cancelar Desenho
          </button>
        </div>
      )}

      {/* Help Text */}
      {!isDrawing && (
        <div className="text-xs text-gray-500 space-y-1">
          <p className="flex items-center gap-1">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Clique em &quot;Nova Geocerca&quot; para começar
          </p>
          <p className="flex items-center gap-1">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
            </svg>
            Toque duas vezes para finalizar polígono
          </p>
        </div>
      )}
    </div>
  );
}
