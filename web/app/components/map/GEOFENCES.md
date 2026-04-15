# Geofence Components

Documentation for the React components used to manage and render geofences on the map.

## Index

- [DrawingControl](#drawingcontrol)
- [GeofenceLayer](#geofencelayer)
- [Usage Examples](#usage-examples)

---

## DrawingControl

Component for creating and editing geofences on the map using Leaflet.draw.

### Props

| Prop | Type | Description |
|------|------|-----------|
| `activeTool` | `DrawingTool` | Active tool ('polygon', 'rectangle', 'circle') |
| `isDrawing` | `boolean` | Indicates whether drawing mode is active |
| `onGeometryDrawn` | `(geometry: DrawnGeometry) => void` | Callback invoked when geometry is drawn |
| `onDrawingStart` | `() => void` | Callback on drawing start (optional) |
| `onDrawingStop` | `() => void` | Callback on drawing end (optional) |
| `drawingLayerRef` | `React.MutableRefObject<L.Layer \| null>` | Ref to the drawn layer |

### Types

```typescript
import { GeofenceType } from '../../types/geofence';

type DrawingTool = 'polygon' | 'rectangle' | 'circle';

interface DrawnGeometry {
  type: GeofenceType;
  coordinates: number[][] | number[];
  radius?: number; // circles only
}
```

### Features

- **Polygon drawing**: Create free-form polygonal areas
- **Rectangle drawing**: Create rectangular areas
- **Circle drawing**: Create circular areas with a defined radius
- **Editing**: Edit existing geometries
- **Deletion**: Remove drawn geometries

### Basic Example

```tsx
import { useRef, useState } from 'react';
import { MapContainer } from 'react-leaflet';
import { DrawingControl } from '@/app/components/map/DrawingControl';
import { DrawnGeometry, DrawingTool } from '@/app/hooks/useDrawing';
import L from 'leaflet';

function MapWithDrawing() {
  const [activeTool, setActiveTool] = useState<DrawingTool>('polygon');
  const [isDrawing, setIsDrawing] = useState(false);
  const drawingLayerRef = useRef<L.Layer | null>(null);

  const handleGeometryDrawn = (geometry: DrawnGeometry) => {
    console.log('Drawn geometry:', geometry);
    // {
    //   type: 'POLYGON',
    //   coordinates: [[[lng, lat], [lng, lat], ...]]
    // }
  };

  return (
    <MapContainer center={[-19.9167, -43.9345]} zoom={13}>
      <DrawingControl
        activeTool={activeTool}
        isDrawing={isDrawing}
        onGeometryDrawn={handleGeometryDrawn}
        onDrawingStart={() => setIsDrawing(true)}
        onDrawingStop={() => setIsDrawing(false)}
        drawingLayerRef={drawingLayerRef}
      />
    </MapContainer>
  );
}
```

### Example With Tool Selection

```tsx
function MapWithToolSelection() {
  const [activeTool, setActiveTool] = useState<DrawingTool>('polygon');
  const [isDrawing, setIsDrawing] = useState(false);
  const drawingLayerRef = useRef<L.Layer | null>(null);
  const [drawnGeometry, setDrawnGeometry] = useState<DrawnGeometry | null>(null);

  const tools = [
    { id: 'polygon', label: 'Polygon', icon: '⬡' },
    { id: 'rectangle', label: 'Rectangle', icon: '▭' },
    { id: 'circle', label: 'Circle', icon: '○' },
  ] as const;

  return (
    <div>
      {/* Toolbar */}
      <div className="drawing-toolbar">
        {tools.map((tool) => (
          <button
            key={tool.id}
            onClick={() => {
              setActiveTool(tool.id);
              setIsDrawing(true);
            }}
            className={activeTool === tool.id ? 'active' : ''}
          >
            {tool.icon} {tool.label}
          </button>
        ))}
        <button onClick={() => setIsDrawing(false)}>
          Cancel
        </button>
      </div>

      {/* Map */}
      <MapContainer center={[-19.9167, -43.9345]} zoom={13} style={{ height: '500px' }}>
        <DrawingControl
          activeTool={activeTool}
          isDrawing={isDrawing}
          onGeometryDrawn={(geom) => {
            setDrawnGeometry(geom);
            setIsDrawing(false);
          }}
          onDrawingStart={() => setIsDrawing(true)}
          onDrawingStop={() => setIsDrawing(false)}
          drawingLayerRef={drawingLayerRef}
        />
      </MapContainer>

      {/* Geometry preview */}
      {drawnGeometry && (
        <pre>{JSON.stringify(drawnGeometry, null, 2)}</pre>
      )}
    </div>
  );
}
```

---

## GeofenceLayer

Component for rendering a geofence on the map.

### Props

| Prop | Type | Description |
|------|------|-----------|
| `geofence` | `Geofence` | Geofence object to render |

### Types

```typescript
interface Geofence {
  id: string;
  name: string;
  type: GeofenceType;
  geometry: {
    type: string;
    coordinates: number[][][] | number[];
  };
  color?: string;
  status: 'active' | 'inactive';
}

enum GeofenceType {
  POLYGON = 'POLYGON',
  CIRCLE = 'CIRCLE',
}
```

### Features

- **Polygon rendering**: Converts GeoJSON coordinates to Leaflet
- **Circle rendering**: Supports circular geofences
- **Styling**: Customizable colors with transparency
- **Tooltip**: Shows name and status on hover
- **Coordinate conversion**: Automatic GeoJSON [lng, lat] → Leaflet [lat, lng]

### Basic Example

```tsx
import { MapContainer } from 'react-leaflet';
import { GeofenceLayer } from '@/app/components/map/GeofenceLayer';
import { Geofence, GeofenceType } from '@/app/types/geofence';

const geofence: Geofence = {
  id: '1',
  name: 'Restricted Area A',
  type: GeofenceType.POLYGON,
  geometry: {
    type: 'Polygon',
    coordinates: [[
      [-43.94, -19.92],
      [-43.93, -19.92],
      [-43.93, -19.91],
      [-43.94, -19.91],
      [-43.94, -19.92],
    ]],
  },
  color: '#EF4444',
  status: 'active',
};

function MapWithGeofence() {
  return (
    <MapContainer center={[-19.9167, -43.9345]} zoom={13}>
      <GeofenceLayer geofence={geofence} />
    </MapContainer>
  );
}
```

### Example With Multiple Geofences

```tsx
import { MapContainer } from 'react-leaflet';
import { GeofenceLayer } from '@/app/components/map/GeofenceLayer';
import { Geofence, GeofenceType } from '@/app/types/geofence';

const geofences: Geofence[] = [
  {
    id: '1',
    name: 'Restricted Area A',
    type: GeofenceType.POLYGON,
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [-43.94, -19.92],
        [-43.93, -19.92],
        [-43.93, -19.91],
        [-43.94, -19.91],
        [-43.94, -19.92],
      ]],
    },
    color: '#EF4444', // Red
    status: 'active',
  },
  {
    id: '2',
    name: 'Operation Area B',
    type: GeofenceType.CIRCLE,
    geometry: {
      type: 'Point',
      coordinates: [-43.935, -19.915],
    },
    color: '#3B82F6', // Blue
    status: 'active',
  },
  {
    id: '3',
    name: 'Maintenance Area',
    type: GeofenceType.POLYGON,
    geometry: {
      type: 'Polygon',
      coordinates: [[
        [-43.95, -19.93],
        [-43.945, -19.93],
        [-43.945, -19.925],
        [-43.95, -19.925],
        [-43.95, -19.93],
      ]],
    },
    color: '#10B981', // Green
    status: 'inactive',
  },
];

function MapWithMultipleGeofences() {
  return (
    <MapContainer 
      center={[-19.9167, -43.9345]} 
      zoom={13}
      style={{ height: '600px', width: '100%' }}
    >
      {geofences.map((geofence) => (
        <GeofenceLayer key={geofence.id} geofence={geofence} />
      ))}
    </MapContainer>
  );
}
```

---

## Usage Examples

### Full Example: Create and Visualize a Geofence

```tsx
import { useState, useRef } from 'react';
import { MapContainer, TileLayer } from 'react-leaflet';
import { DrawingControl } from '@/app/components/map/DrawingControl';
import { GeofenceLayer } from '@/app/components/map/GeofenceLayer';
import { DrawnGeometry, DrawingTool } from '@/app/hooks/useDrawing';
import { Geofence, GeofenceType } from '@/app/types/geofence';
import L from 'leaflet';

export function GeofenceManager() {
  const [activeTool, setActiveTool] = useState<DrawingTool>('polygon');
  const [isDrawing, setIsDrawing] = useState(false);
  const drawingLayerRef = useRef<L.Layer | null>(null);
  const [geofences, setGeofences] = useState<Geofence[]>([]);
  const [newGeofenceName, setNewGeofenceName] = useState('');

  const handleGeometryDrawn = (geometry: DrawnGeometry) => {
    const newGeofence: Geofence = {
      id: `temp-${Date.now()}`,
      name: newGeofenceName || 'New Geofence',
      type: geometry.type,
      geometry: {
        type: geometry.type === GeofenceType.CIRCLE ? 'Point' : 'Polygon',
        coordinates: geometry.coordinates,
      },
      color: '#3B82F6',
      status: 'active',
    };

    setGeofences([...geofences, newGeofence]);
    setNewGeofenceName('');
    setIsDrawing(false);
  };

  return (
    <div className="geofence-manager">
      {/* Control panel */}
      <div className="control-panel">
        <h3>Create Geofence</h3>
        
        <input
          type="text"
          placeholder="Geofence name"
          value={newGeofenceName}
          onChange={(e) => setNewGeofenceName(e.target.value)}
        />

        <div className="tool-buttons">
          <button
            onClick={() => {
              setActiveTool('polygon');
              setIsDrawing(true);
            }}
            className={activeTool === 'polygon' && isDrawing ? 'active' : ''}
          >
            ⬡ Polygon
          </button>
          <button
            onClick={() => {
              setActiveTool('rectangle');
              setIsDrawing(true);
            }}
            className={activeTool === 'rectangle' && isDrawing ? 'active' : ''}
          >
            ▭ Rectangle
          </button>
          <button
            onClick={() => {
              setActiveTool('circle');
              setIsDrawing(true);
            }}
            className={activeTool === 'circle' && isDrawing ? 'active' : ''}
          >
            ○ Circle
          </button>
        </div>

        <button onClick={() => setIsDrawing(false)}>
          Cancel Drawing
        </button>

        {/* Geofence list */}
        <div className="geofence-list">
          <h4>Geofences ({geofences.length})</h4>
          {geofences.map((g) => (
            <div key={g.id} className="geofence-item">
              <span style={{ color: g.color }}>●</span>
              {g.name}
            </div>
          ))}
        </div>
      </div>

      {/* Map */}
      <MapContainer
        center={[-19.9167, -43.9345]}
        zoom={13}
        style={{ height: '600px', flex: 1 }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="© OpenStreetMap"
        />

        {/* Drawing component */}
        <DrawingControl
          activeTool={activeTool}
          isDrawing={isDrawing}
          onGeometryDrawn={handleGeometryDrawn}
          onDrawingStart={() => setIsDrawing(true)}
          onDrawingStop={() => setIsDrawing(false)}
          drawingLayerRef={drawingLayerRef}
        />

        {/* Render existing geofences */}
        {geofences.map((geofence) => (
          <GeofenceLayer key={geofence.id} geofence={geofence} />
        ))}
      </MapContainer>
    </div>
  );
}
```

### Example: Editing an Existing Geofence

```tsx
import { useState, useRef } from 'react';
import { MapContainer } from 'react-leaflet';
import { DrawingControl } from '@/app/components/map/DrawingControl';
import { GeofenceLayer } from '@/app/components/map/GeofenceLayer';
import { DrawnGeometry } from '@/app/hooks/useDrawing';
import { Geofence } from '@/app/types/geofence';
import L from 'leaflet';

interface EditGeofenceProps {
  geofence: Geofence;
  onSave: (updated: Geofence) => void;
  onCancel: () => void;
}

export function EditGeofence({ geofence, onSave, onCancel }: EditGeofenceProps) {
  const [isEditing, setIsEditing] = useState(false);
  const drawingLayerRef = useRef<L.Layer | null>(null);

  const handleGeometryDrawn = (geometry: DrawnGeometry) => {
    onSave({
      ...geofence,
      geometry: {
        type: geometry.type === 'CIRCLE' ? 'Point' : 'Polygon',
        coordinates: geometry.coordinates,
      },
    });
    setIsEditing(false);
  };

  return (
    <div>
      <div className="edit-toolbar">
        <h3>Editing: {geofence.name}</h3>
        <button onClick={() => setIsEditing(true)}>
          Edit Shape
        </button>
        <button onClick={onCancel}>
          Cancel
        </button>
      </div>

      <MapContainer
        center={[-19.9167, -43.9345]}
        zoom={13}
        style={{ height: '500px' }}
      >
        <DrawingControl
          activeTool="polygon"
          isDrawing={isEditing}
          onGeometryDrawn={handleGeometryDrawn}
          onDrawingStop={() => setIsEditing(false)}
          drawingLayerRef={drawingLayerRef}
        />
        
        <GeofenceLayer geofence={geofence} />
      </MapContainer>
    </div>
  );
}
```

### Example: Filtering Geofences by Status

```tsx
import { useState, useMemo } from 'react';
import { MapContainer } from 'react-leaflet';
import { GeofenceLayer } from '@/app/components/map/GeofenceLayer';
import { Geofence } from '@/app/types/geofence';

interface FilteredGeofencesProps {
  geofences: Geofence[];
}

export function FilteredGeofences({ geofences }: FilteredGeofencesProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const filteredGeofences = useMemo(() => {
    if (statusFilter === 'all') return geofences;
    return geofences.filter((g) => g.status === statusFilter);
  }, [geofences, statusFilter]);

  return (
    <div>
      <div className="filter-bar">
        <label>Filter by status:</label>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
        >
          <option value="all">All</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
        <span>Showing {filteredGeofences.length} of {geofences.length}</span>
      </div>

      <MapContainer
        center={[-19.9167, -43.9345]}
        zoom={13}
        style={{ height: '600px' }}
      >
        {filteredGeofences.map((geofence) => (
          <GeofenceLayer key={geofence.id} geofence={geofence} />
        ))}
      </MapContainer>
    </div>
  );
}
```

---

## Implementation Notes

### Leaflet.draw

`DrawingControl` uses the `leaflet-draw` library for drawing functionality. Make sure to import the CSS styles:

```typescript
import 'leaflet-draw/dist/leaflet.draw.css';
import 'leaflet-draw';
```

### Coordinate Conversion

- **GeoJSON**: Uses `[longitude, latitude]` format
- **Leaflet**: Uses `[latitude, longitude]` format

`GeofenceLayer` handles the conversion automatically when rendering.

### Colors

Colors are applied as:
- **Fill**: 30% opacity of the base color
- **Border**: 20% darker than the base color

### Performance

For best performance with many geofences:
- Use `React.memo` on the parent component
- Consider virtualization for large lists
- Use clustering if needed

---

## Tests

See the E2E tests in [`cypress/e2e/map.cy.ts`](../cypress/e2e/map.cy.ts) for examples of how to test these components.
