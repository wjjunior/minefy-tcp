# DrawingControl

Component for drawing geofences on the map using Leaflet.draw.

## Overview

`DrawingControl` integrates the Leaflet.draw library with React Leaflet, enabling the creation of geofences as polygons, rectangles, or circles.

## Props

| Prop | Type | Required | Description |
|------|------|-------------|-----------|
| `activeTool` | `DrawingTool` | Yes | Active tool: `'polygon'`, `'rectangle'`, `'circle'`, or `null` |
| `isDrawing` | `boolean` | Yes | Indicates whether drawing mode is active |
| `onGeometryDrawn` | `(geometry: DrawnGeometry) => void` | Yes | Callback invoked when a shape is drawn |
| `onDrawingStart` | `() => void` | No | Callback invoked when drawing starts |
| `onDrawingStop` | `() => void` | No | Callback invoked when drawing ends |
| `drawingLayerRef` | `React.MutableRefObject<L.Layer \| null>` | Yes | Ref to the current drawing layer |

## Types

```typescript
type DrawingTool = 'polygon' | 'rectangle' | 'circle' | null;

interface DrawnGeometry {
  type: GeofenceType;        // 'polygon' | 'circle'
  coordinates: number[][][] | number[];  // GeoJSON coordinates
  radius?: number;           // Circles only (meters)
}
```

## Usage Examples

### Basic

```tsx
import { useDrawing } from '../../hooks/useDrawing';
import { DrawingControl } from './DrawingControl';

function MapWithDrawing() {
  const {
    isDrawing,
    activeTool,
    startDrawing,
    stopDrawing,
    setDrawnGeometry,
    drawingLayerRef,
  } = useDrawing();

  const handleGeometryDrawn = (geometry: DrawnGeometry) => {
    console.log('Drawn geometry:', geometry);
    setDrawnGeometry(geometry);
  };

  return (
    <MapContainer>
      <DrawingControl
        activeTool={activeTool}
        isDrawing={isDrawing}
        onGeometryDrawn={handleGeometryDrawn}
        onDrawingStart={() => console.log('Drawing started')}
        onDrawingStop={() => console.log('Drawing stopped')}
        drawingLayerRef={drawingLayerRef}
      />
    </MapContainer>
  );
}
```

### With Tool Selection

```tsx
function DrawingToolsExample() {
  const [activeTool, setActiveTool] = useState<DrawingTool>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const drawingLayerRef = useRef<L.Layer | null>(null);

  const startDrawing = (tool: DrawingTool) => {
    setActiveTool(tool);
    setIsDrawing(true);
  };

  return (
    <div>
      {/* Tool buttons */}
      <div className="toolbar">
        <button onClick={() => startDrawing('polygon')}>
          Draw Polygon
        </button>
        <button onClick={() => startDrawing('rectangle')}>
          Draw Rectangle
        </button>
        <button onClick={() => startDrawing('circle')}>
          Draw Circle
        </button>
        <button onClick={() => setIsDrawing(false)}>
          Cancel
        </button>
      </div>

      <MapContainer>
        <DrawingControl
          activeTool={activeTool}
          isDrawing={isDrawing}
          onGeometryDrawn={(geom) => console.log(geom)}
          drawingLayerRef={drawingLayerRef}
        />
      </MapContainer>
    </div>
  );
}
```

## Behavior

### Drawing Mode

When `isDrawing` is `true` and `activeTool` is set:
- The cursor turns into a crosshair
- The user can draw on the map
- After completion, `onGeometryDrawn` is called

### Validations

- **Polygon**: Self-intersection is not allowed
- **Circle**: Shows the radius in meters while drawing
- **Rectangle**: Shows the area while drawing

### Coordinates

The component automatically converts Leaflet coordinates (lat, lng) to GeoJSON (lng, lat) and closes polygons when needed.

## Edge Cases

### Canceling a Drawing

```tsx
// If the user presses ESC or cancels,
// call stopDrawing to clear state
stopDrawing();

// Remove the layer if needed
if (drawingLayerRef.current) {
  drawingLayerRef.current.remove();
  drawingLayerRef.current = null;
}
```

### Multiple Drawings

The component automatically clears previous drawings when a new one is created:

```typescript
// Inside the component
featureGroup.clearLayers(); // Clears previous drawings
```

### Shape Editing

DrawingControl supports editing via Leaflet.draw:
- Double-click to edit vertices
- Drag vertices to reshape
- Delete button to remove

## Styles

The component applies default styles:

```css
/* Drawing colors */
color: #3B82F6;        /* Drawing blue */
weight: 3;             /* Line weight */
fillOpacity: 0.3;      /* Fill transparency */

/* Cursor */
.cursor-crosshair {    /* While drawing */
  cursor: crosshair;
}
```

## Limitations

1. **One shape at a time**: Does not support multiple simultaneous shapes
2. **No drawing persistence**: Drawings are lost unless saved
3. **Requires useDrawing hook**: Must be used together with the hook

## Troubleshooting

### Issue: Drawing does not appear
**Fix**: Verify that `drawingLayerRef` is being passed correctly

### Issue: Leaflet type errors
**Fix**: The component uses `@ts-expect-error` to work around type mismatches between leaflet and leaflet-draw

### Issue: Cursor does not change
**Fix**: Verify that the Tailwind CSS classes are available
