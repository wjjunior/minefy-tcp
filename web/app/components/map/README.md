# Map Components

Documentation for the complex map components of Minefy TCP.

## Index

- [DrawingControl](./DrawingControl.md) - Geofence drawing control
- [GeofenceLayer](./GeofenceLayer.md) - Geofence rendering
- [VehicleLayer](./VehicleLayer.md) - Vehicle rendering

## Overview

These components work together to provide a full experience for visualizing and interacting with geofences and vehicles in real time.

```tsx
import { MapContainer, DrawingControl, GeofenceLayer, VehicleLayer } from './components/map';

function MapPage() {
  return (
    <MapContainer
      geofences={geofences}
      vehicles={vehicles}
    />
  );
}
```

## Architecture

```
MapContainer (Container)
├── DrawingControl (Geofence drawing)
├── GeofenceLayer (Geofence layer)
├── VehicleLayer (Vehicle layer)
├── MapControls (Map controls)
└── VehicleDetailPanel (Detail panel)
```

## Dependencies

- `react-leaflet` - React wrapper for Leaflet
- `leaflet` - Map library
- `leaflet-draw` - Drawing tools
- `@apollo/client` - GraphQL client for subscriptions
