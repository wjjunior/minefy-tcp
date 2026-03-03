# Componentes do Mapa

Documentação dos componentes complexos de mapa do Minefy TCP.

## Índice

- [DrawingControl](./DrawingControl.md) - Controle de desenho de geocercas
- [GeofenceLayer](./GeofenceLayer.md) - Renderização de geocercas
- [VehicleLayer](./VehicleLayer.md) - Renderização de veículos

## Visão Geral

Estes componentes trabalham em conjunto para fornecer uma experiência completa de visualização e interação com geocercas e veículos em tempo real.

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

## Arquitetura

```
MapContainer (Container)
├── DrawingControl (Desenho de geocercas)
├── GeofenceLayer (Camada de geocercas)
├── VehicleLayer (Camada de veículos)
├── MapControls (Controles do mapa)
└── VehicleDetailPanel (Painel de detalhes)
```

## Dependências

- `react-leaflet` - Wrapper React para Leaflet
- `leaflet` - Biblioteca de mapas
- `leaflet-draw` - Ferramentas de desenho
- `@apollo/client` - GraphQL client para subscriptions
