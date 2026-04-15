# VehicleLayer

Component for rendering vehicles on the map with custom markers and real-time information.

## Overview

`VehicleLayer` renders vehicle markers on the map, showing status, position, speed, and driver information. It supports tooltips, popups, and follow mode.

## Props

| Prop | Type | Required | Description |
|------|------|-------------|-----------|
| `vehicles` | `Vehicle[]` | Yes | List of vehicles to render |
| `followedVehicleId` | `string \| null` | No | ID of the followed vehicle (centers the map) |
| `onVehicleClick` | `(vehicle: Vehicle) => void` | Yes | Callback invoked when a vehicle is clicked |

## Types

```typescript
interface Vehicle {
  id: string;
  plate: string;
  model?: string;
  brand?: string;
  year?: number;
  color?: string;
  photoUrl?: string;
  status: VehicleStatus;      // 'online' | 'offline' | 'idle' | 'moving' | 'alert'
  position?: VehiclePosition;
  telemetry?: VehicleTelemetry;
  driver?: VehicleDriver;
  lastUpdate?: string;
}

interface VehiclePosition {
  lat: number;
  lng: number;
  heading?: number;    // Heading in degrees (0-360)
  speed?: number;      // Speed in km/h
  timestamp: string;
}

interface VehicleDriver {
  id: string;
  name: string;
  phone?: string;
  photoUrl?: string;
}

type VehicleStatus = 'online' | 'offline' | 'idle' | 'moving' | 'alert' | 'unknown';
```

## Usage Examples

### Basic

```tsx
import { VehicleLayer } from './VehicleLayer';

function MapWithVehicles() {
  const vehicles = [
    {
      id: '1',
      plate: 'ABC-1234',
      brand: 'Toyota',
      model: 'Hilux',
      status: 'moving',
      position: {
        lat: -19.9167,
        lng: -43.9345,
        speed: 60,
        heading: 45,
        timestamp: new Date().toISOString(),
      },
      driver: {
        id: '1',
        name: 'João Silva',
      },
    },
  ];

  const handleVehicleClick = (vehicle: Vehicle) => {
    console.log('Vehicle clicked:', vehicle.plate);
  };

  return (
    <MapContainer>
      <VehicleLayer
        vehicles={vehicles}
        onVehicleClick={handleVehicleClick}
      />
    </MapContainer>
  );
}
```

### With Follow Mode

```tsx
import { useState } from 'react';
import { VehicleLayer } from './VehicleLayer';

function MapWithFollow() {
  const [followedVehicleId, setFollowedVehicleId] = useState<string | null>(null);

  const handleVehicleClick = (vehicle: Vehicle) => {
    // Toggle follow mode
    setFollowedVehicleId(prev => 
      prev === vehicle.id ? null : vehicle.id
    );
  };

  return (
    <MapContainer>
      <VehicleLayer
        vehicles={vehicles}
        followedVehicleId={followedVehicleId}
        onVehicleClick={handleVehicleClick}
      />
    </MapContainer>
  );
}
```

### With Filtering

```tsx
function FilteredVehicles({ 
  vehicles, 
  statusFilter 
}: { 
  vehicles: Vehicle[];
  statusFilter: VehicleStatus[];
}) {
  const filteredVehicles = vehicles.filter(v => 
    statusFilter.includes(v.status)
  );

  return (
    <VehicleLayer
      vehicles={filteredVehicles}
      onVehicleClick={handleVehicleClick}
    />
  );
}
```

## Markers

### Colors by Status

| Status | Color | Usage |
|--------|-----|-----|
| `online` / `moving` | `#10B981` (Green) | Vehicle in motion |
| `idle` | `#F59E0B` (Amber) | Vehicle stopped |
| `alert` | `#EF4444` (Red) | Vehicle in alert |
| `offline` | `#6B7280` (Gray) | Vehicle offline |
| `unknown` | `#9CA3AF` (Light gray) | Unknown status |

### Custom Icon

The marker is an arrow-shaped SVG icon that rotates based on the heading:

```typescript
function createVehicleIcon(
  status: VehicleStatus, 
  heading: number = 0, 
  isFollowed: boolean = false
): L.DivIcon {
  const color = getStatusColor(status);
  const size = isFollowed ? 32 : 24;
  
  return L.divIcon({
    html: `
      <div style="
        background-color: ${color};
        border: 3px solid white;
        border-radius: 50%;
        transform: rotate(${heading}deg);
      ">
        <svg><!-- arrow --></svg>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}
```

### Follow Mode

When a vehicle is being followed:
- The marker grows in size (32px vs 24px)
- The map automatically centers on the vehicle's position
- Smooth animation is used while moving

## Tooltip

Tooltip shown on hover:

```
┌─────────────────┐
│ ABC-1234        │  <- Plate
│ 60 km/h         │  <- Speed
│ João Silva      │  <- Driver (optional)
└─────────────────┘
```

## Popup

Popup shown on click:

```
┌─────────────────────────────────┐
│ [photo] ABC-1234         │  <- Photo + Plate
│     Toyota Hilux         │  <- Brand/Model
│─────────────────────────────────│
│ Status:      Moving        │
│ Speed:       60 km/h       │
│ Driver:      João Silva    │
│ Updated:     14:32         │
│─────────────────────────────────│
│ Click for more details     │
└─────────────────────────────────┘
```

## Edge Cases

### Vehicle Without Position

Vehicles without coordinates are not rendered:

```tsx
if (!vehicle.position) return null;
```

### Position (0, 0)

Check that the position is valid before passing it to the component:

```tsx
const validVehicles = vehicles.filter(v => 
  v.position && 
  (v.position.lat !== 0 || v.position.lng !== 0)
);
```

### Invalid Heading

If the heading is not provided, 0° (north) is used:

```typescript
const icon = createVehicleIcon(
  vehicle.status, 
  vehicle.position?.heading ?? 0,  // Default: 0
  isFollowed
);
```

### Vehicle Without Driver

The driver field is optional:

```tsx
{vehicle.driver && (
  <div className="text-gray-500 text-xs">
    {vehicle.driver.name}
  </div>
)}
```

## Performance

### useMemo for Icon

The icon is memoized to avoid unnecessary recreations:

```typescript
const icon = useMemo(() => 
  createVehicleIcon(
    vehicle.status, 
    vehicle.position?.heading, 
    isFollowed
  ),
  [vehicle.status, vehicle.position?.heading, isFollowed]
);
```

### Centering Animation

When following a vehicle, the map uses smooth animation:

```typescript
useEffect(() => {
  if (followedVehicleId) {
    const vehicle = vehicles.find(v => v.id === followedVehicleId);
    if (vehicle?.position) {
      map.panTo(
        [vehicle.position.lat, vehicle.position.lng], 
        { animate: true }
      );
    }
  }
}, [followedVehicleId, vehicles, map]);
```

### Vehicle Limit

For large fleets (>100 vehicles), consider:

1. **Clustering**: Group nearby vehicles
2. **Virtualization**: Render only visible ones
3. **Zoom limit**: Show all only at high zoom

```tsx
// Example limit
const MAX_VISIBLE_VEHICLES = 50;

const displayedVehicles = zoom > 12 
  ? vehicles 
  : vehicles.slice(0, MAX_VISIBLE_VEHICLES);
```

## Formatting

### Speed

```typescript
function formatSpeed(speed?: number): string {
  if (speed === undefined || speed === null) return '--';
  return `${Math.round(speed)} km/h`;
}
```

### Timestamp

```typescript
function formatTimestamp(timestamp?: string): string {
  if (!timestamp) return '--';
  const date = new Date(timestamp);
  return date.toLocaleTimeString('pt-BR', { 
    hour: '2-digit', 
    minute: '2-digit' 
  });
}
```

## Integration with MapContainer

```tsx
// MapContainer.tsx
import { VehicleLayer } from './VehicleLayer';

export function MapContainer({ 
  vehicles, 
  followedVehicleId,
  onVehicleClick 
}: Props) {
  return (
    <LeafletMap center={center} zoom={zoom}>
      <TileLayer url="..." />
      
      <VehicleLayer
        vehicles={vehicles}
        followedVehicleId={followedVehicleId}
        onVehicleClick={onVehicleClick}
      />
    </LeafletMap>
  );
}
```

## Troubleshooting

### Issue: Markers do not appear
**Check**:
1. Vehicles have valid positions (lat, lng)
2. Coordinates are in the correct format
3. The vehicle array is not empty

### Issue: Follow mode does not work
**Check**:
1. `followedVehicleId` is being passed correctly
2. The vehicle exists in the list
3. The vehicle has a valid position

### Issue: Tooltip/popup does not appear
**Check**:
1. Leaflet event handlers are configured
2. No CSS is overlapping the elements
3. The react-leaflet version is compatible
