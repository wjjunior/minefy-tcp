# VehicleLayer

Componente para renderização de veículos no mapa com marcadores customizados e informações em tempo real.

## Visão Geral

O `VehicleLayer` renderiza marcadores de veículos no mapa, exibindo informações de status, posição, velocidade e motorista. Suporta tooltips, popups e modo de acompanhamento (follow).

## Props

| Prop | Tipo | Obrigatório | Descrição |
|------|------|-------------|-----------|
| `vehicles` | `Vehicle[]` | Sim | Lista de veículos a serem renderizados |
| `followedVehicleId` | `string \| null` | Não | ID do veículo sendo seguido (centraliza o mapa) |
| `onVehicleClick` | `(vehicle: Vehicle) => void` | Sim | Callback chamado ao clicar em um veículo |

## Tipos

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
  heading?: number;    // Direção em graus (0-360)
  speed?: number;      // Velocidade em km/h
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

## Exemplos de Uso

### Básico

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
    console.log('Veículo clicado:', vehicle.plate);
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

### Com Acompanhamento (Follow Mode)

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

### Com Filtragem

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

## Marcadores

### Cores por Status

| Status | Cor | Uso |
|--------|-----|-----|
| `online` / `moving` | `#10B981` (Verde) | Veículo em movimento |
| `idle` | `#F59E0B` (Âmbar) | Veículo parado |
| `alert` | `#EF4444` (Vermelho) | Veículo em alerta |
| `offline` | `#6B7280` (Cinza) | Veículo offline |
| `unknown` | `#9CA3AF` (Cinza claro) | Status desconhecido |

### Ícone Customizado

O marcador é um ícone SVG em formato de seta que rota de acordo com o heading:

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
        <svg><!-- seta --></svg>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}
```

### Modo Follow

Quando um veículo está sendo seguido:
- O marcador aumenta de tamanho (32px vs 24px)
- O mapa centraliza automaticamente na posição do veículo
- Usa animação suave ao mover

## Tooltip

Tooltip exibido no hover:

```
┌─────────────────┐
│ ABC-1234        │  <- Placa
│ 60 km/h         │  <- Velocidade
│ João Silva      │  <- Motorista (opcional)
└─────────────────┘
```

## Popup

Popup exibido no click:

```
┌─────────────────────────────────┐
│ [📷] ABC-1234            │  <- Foto + Placa
│     Toyota Hilux         │  <- Marca/Modelo
│─────────────────────────────────│
│ Status:      Em movimento  │
│ Velocidade:  60 km/h       │
│ Motorista:   João Silva    │
│ Atualização: 14:32         │
│─────────────────────────────────│
│ Clique para mais detalhes  │
└─────────────────────────────────┘
```

## Edge Cases

### Veículo sem Posição

Veículos sem coordenadas não são renderizados:

```tsx
if (!vehicle.position) return null;
```

### Posição (0, 0)

Verifique se a posição é válida antes de passar para o componente:

```tsx
const validVehicles = vehicles.filter(v => 
  v.position && 
  (v.position.lat !== 0 || v.position.lng !== 0)
);
```

### Heading Inválido

Se o heading não for fornecido, usa 0° (norte):

```typescript
const icon = createVehicleIcon(
  vehicle.status, 
  vehicle.position?.heading ?? 0,  // Default: 0
  isFollowed
);
```

### Veículo sem Motorista

O campo motorista é opcional:

```tsx
{vehicle.driver && (
  <div className="text-gray-500 text-xs">
    {vehicle.driver.name}
  </div>
)}
```

## Performance

### useMemo para Ícone

O ícone é memorizado para evitar recriações:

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

### Animação de Centralização

Ao seguir um veículo, o mapa usa animação suave:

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

### Limite de Veículos

Para grandes frotas (>100 veículos), considere:

1. **Clustering**: Agrupar veículos próximos
2. **Virtualização**: Renderizar apenas visíveis
3. **Limitação de Zoom**: Mostrar todos apenas em zoom alto

```tsx
// Exemplo de limitação
const MAX_VISIBLE_VEHICLES = 50;

const displayedVehicles = zoom > 12 
  ? vehicles 
  : vehicles.slice(0, MAX_VISIBLE_VEHICLES);
```

## Formatação

### Velocidade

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

## Integração com MapContainer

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

### Problema: Marcadores não aparecem
**Verifique**:
1. Os veículos têm posição válida (lat, lng)
2. As coordenadas estão no formato correto
3. O array de veículos não está vazio

### Problema: Modo follow não funciona
**Verifique**:
1. `followedVehicleId` está sendo passado corretamente
2. O veículo existe na lista
3. O veículo tem posição válida

### Problema: Tooltip/popup não aparece
**Verifique**:
1. Os event handlers do Leaflet estão configurados
2. Não há CSS sobrepondo os elementos
3. A versão do react-leaflet é compatível
