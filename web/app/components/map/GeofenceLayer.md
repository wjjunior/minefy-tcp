# GeofenceLayer

Component for rendering geofences on the map.

## Overview

`GeofenceLayer` renders a single geofence on the map, supporting polygons and circles with dynamic styling based on the geofence's state and color.

## Props

| Prop | Type | Required | Description |
|------|------|-------------|-----------|
| `geofence` | `Geofence` | Yes | Geofence object to render |

## Types

```typescript
interface Geofence {
  id: number;
  operationId: number;
  name: string;
  type: GeofenceType;        // 'polygon' | 'circle'
  geometry: GeoJSONGeometry;
  color: string;             // Hex color (e.g., '#FF0000')
  triggerOn: GeofenceTriggerOn;  // 'enter' | 'exit' | 'both'
  activeHours?: ActiveHours | null;
  vehicleIds?: number[] | null;
  status: GeofenceStatus;    // 'active' | 'inactive'
  createdAt: Date;
  updatedAt: Date;
}

interface GeoJSONGeometry {
  type: string;
  coordinates?: number[][][] | number[][] | number[];
}

// For polygons: coordinates is number[][][]
// [[[lng, lat], [lng, lat], ...]]

// For circles: coordinates is number[] (center)
// [lng, lat]
```

## Usage Examples

### Basic

```tsx
import { GeofenceLayer } from './GeofenceLayer';
import { GeofenceType, GeofenceStatus } from '../../types/geofence';

const geofence = {
  id: 1,
  operationId: 1,
  name: 'Restricted Area',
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
  triggerOn: GeofenceTriggerOn.ENTER,
  status: GeofenceStatus.ACTIVE,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function MapWithGeofence() {
  return (
    <MapContainer>
      <GeofenceLayer geofence={geofence} />
    </MapContainer>
  );
}
```

### Multiple Geofences

```tsx
import { GeofenceLayer } from './GeofenceLayer';

function MapWithMultipleGeofences({ geofences }: { geofences: Geofence[] }) {
  return (
    <MapContainer>
      {geofences.map((geofence) => (
        <GeofenceLayer 
          key={geofence.id} 
          geofence={geofence} 
        />
      ))}
    </MapContainer>
  );
}
```

### With Visibility Filter

```tsx
function FilteredGeofences({ 
  geofences, 
  visible 
}: { 
  geofences: Geofence[];
  visible: boolean;
}) {
  if (!visible) return null;

  return (
    <>
      {geofences.map((geofence) => (
        <GeofenceLayer 
          key={geofence.id} 
          geofence={geofence} 
        />
      ))}
    </>
  );
}
```

## Styling

### Dynamic Colors

The component automatically computes:
- **Fill**: Base color with 30% opacity
- **Border**: Base color darkened by 20%

```typescript
const fillColor = hexToRgba(geofence.color, 0.3);
const borderColor = darkenColor(geofence.color, 20);
```

### Path Options

```typescript
const pathOptions = {
  fillColor,       // Fill color
  fillOpacity: 1,  // Fill opacity
  color,           // Border color
  weight: 2,       // Border weight
  opacity: 1,      // Border opacity
};
```

## Supported Types

### Polygon

```typescript
const polygonGeofence = {
  type: GeofenceType.POLYGON,
  geometry: {
    type: 'Polygon',
    coordinates: [[
      // GeoJSON: [longitude, latitude]
      [-43.94, -19.92],
      [-43.93, -19.92],
      [-43.93, -19.91],
      [-43.94, -19.91],
      [-43.94, -19.92], // Close polygon
    ]],
  },
};
```

**Note**: Coordinates are converted from GeoJSON [lng, lat] to Leaflet [lat, lng] automatically.

### Circle

```typescript
const circleGeofence = {
  type: GeofenceType.CIRCLE,
  geometry: {
    type: 'Point',
    coordinates: [-43.94, -19.92], // [longitude, latitude]
  },
  // Radius in meters - extracted from properties or defaults to 100m
};
```

## Tooltip

Each geofence shows a tooltip on hover:

```tsx
<Tooltip direction="top" offset={[0, -10]} opacity={0.9}>
  <div className="font-medium text-sm">
    {geofence.name}
  </div>
  <div className="text-xs text-gray-600">
    {geofence.status === 'active' ? 'Active' : 'Inactive'}
  </div>
</Tooltip>
```

## Edge Cases

### Invalid Geometry

```tsx
// If coordinates are invalid, the component returns null
if (!coords || !coords[0]) return null;
```

### Circle Without Radius

If the radius is not specified, a default of 100m is used:

```typescript
const radius = extractRadius(geofence.geometry) || 100;
```

### Nested Coordinates

The component handles different coordinate structures:

```typescript
// Polygons may come as number[][] or number[][][]
const coords: L.LatLng[] = Array.isArray(latLngs[0]) 
  ? (latLngs[0] as L.LatLng[])
  : (latLngs as L.LatLng[]);
```

## Performance

### useMemo

The component uses `useMemo` to avoid unnecessary recomputations:

```typescript
const { fillColor, borderColor } = useMemo(() => {
  const baseColor = geofence.color || '#FF0000';
  return {
    fillColor: hexToRgba(baseColor, 0.3),
    borderColor: darkenColor(baseColor, 20),
  };
}, [geofence.color]);
```

### Conditional Rendering

For many geofences, consider virtualization or lazy loading:

```tsx
// Only render geofences visible in the viewport
const visibleGeofences = useVisibleGeofences(geofences, mapBounds);

return (
  <>
    {visibleGeofences.map(g => (
      <GeofenceLayer key={g.id} geofence={g} />
    ))}
  </>
);
```

## Integration with MapContainer

```tsx
// MapContainer.tsx
import { GeofenceLayer } from './GeofenceLayer';

export function MapContainer({ geofences, geofencesVisible }: Props) {
  return (
    <LeafletMap center={center} zoom={zoom}>
      <TileLayer url="..." />
      
      {geofencesVisible && geofences.map((geofence) => (
        <GeofenceLayer 
          key={geofence.id} 
          geofence={geofence} 
        />
      ))}
    </LeafletMap>
  );
}
```

## Troubleshooting

### Issue: Geofence does not appear on the map
**Check**:
1. Coordinates are in the correct format [lng, lat] for GeoJSON
2. The geofence type is set correctly
3. The color is a valid hex (e.g., '#FF0000')

### Issue: Circle has the wrong size
**Fix**: The radius is in meters. Verify it is being extracted correctly from the geometry.

### Issue: Polygon not closing correctly
**Fix**: The first and last points must be identical to close the polygon.
