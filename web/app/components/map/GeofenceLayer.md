# GeofenceLayer

Componente para renderização de geocercas no mapa.

## Visão Geral

O `GeofenceLayer` renderiza uma única geocerca no mapa, suportando polígonos e círculos com estilização dinâmica baseada no estado e cor da geocerca.

## Props

| Prop | Tipo | Obrigatório | Descrição |
|------|------|-------------|-----------|
| `geofence` | `Geofence` | Sim | Objeto da geocerca a ser renderizada |

## Tipos

```typescript
interface Geofence {
  id: number;
  operationId: number;
  name: string;
  type: GeofenceType;        // 'polygon' | 'circle'
  geometry: GeoJSONGeometry;
  color: string;             // Hex color (ex: '#FF0000')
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

// Para polígonos: coordinates é number[][][]
// [[[lng, lat], [lng, lat], ...]]

// Para círculos: coordinates é number[] (centro)
// [lng, lat]
```

## Exemplos de Uso

### Básico

```tsx
import { GeofenceLayer } from './GeofenceLayer';
import { GeofenceType, GeofenceStatus } from '../../types/geofence';

const geofence = {
  id: 1,
  operationId: 1,
  name: 'Área Restrita',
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

### Múltiplas Geocercas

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

### Com Filtro de Visibilidade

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

## Estilização

### Cores Dinâmicas

O componente calcula automaticamente:
- **Fill**: Cor base com 30% de opacidade
- **Borda**: Cor base 20% mais escura

```typescript
const fillColor = hexToRgba(geofence.color, 0.3);
const borderColor = darkenColor(geofence.color, 20);
```

### Opções de Caminho

```typescript
const pathOptions = {
  fillColor,       // Cor de preenchimento
  fillOpacity: 1,  // Opacidade do preenchimento
  color,           // Cor da borda
  weight: 2,       // Espessura da borda
  opacity: 1,      // Opacidade da borda
};
```

## Tipos Suportados

### Polígono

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
      [-43.94, -19.92], // Fechar polígono
    ]],
  },
};
```

**Nota**: As coordenadas são convertidas de GeoJSON [lng, lat] para Leaflet [lat, lng] automaticamente.

### Círculo

```typescript
const circleGeofence = {
  type: GeofenceType.CIRCLE,
  geometry: {
    type: 'Point',
    coordinates: [-43.94, -19.92], // [longitude, latitude]
  },
  // Raio em metros - extraído de propriedades ou padrão de 100m
};
```

## Tooltip

Cada geocerca exibe um tooltip no hover:

```tsx
<Tooltip direction="top" offset={[0, -10]} opacity={0.9}>
  <div className="font-medium text-sm">
    {geofence.name}
  </div>
  <div className="text-xs text-gray-600">
    {geofence.status === 'active' ? 'Ativa' : 'Inativa'}
  </div>
</Tooltip>
```

## Edge Cases

### Geometria Inválida

```tsx
// Se as coordenadas forem inválidas, o componente retorna null
if (!coords || !coords[0]) return null;
```

### Círculo sem Raio

Se o raio não for especificado, usa valor padrão de 100m:

```typescript
const radius = extractRadius(geofence.geometry) || 100;
```

### Coordenadas Aninhadas

O componente lida com diferentes estruturas de coordenadas:

```typescript
// Polígonos podem vir como number[][] ou number[][][]
const coords: L.LatLng[] = Array.isArray(latLngs[0]) 
  ? (latLngs[0] as L.LatLng[])
  : (latLngs as L.LatLng[]);
```

## Performance

### useMemo

O componente usa `useMemo` para evitar recálculos desnecessários:

```typescript
const { fillColor, borderColor } = useMemo(() => {
  const baseColor = geofence.color || '#FF0000';
  return {
    fillColor: hexToRgba(baseColor, 0.3),
    borderColor: darkenColor(baseColor, 20),
  };
}, [geofence.color]);
```

### Renderização Condicional

Para muitas geocercas, considere virtualização ou lazy loading:

```tsx
// Apenas renderizar geocercas visíveis no viewport
const visibleGeofences = useVisibleGeofences(geofences, mapBounds);

return (
  <>
    {visibleGeofences.map(g => (
      <GeofenceLayer key={g.id} geofence={g} />
    ))}
  </>
);
```

## Integração com MapContainer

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

### Problema: Geocerca não aparece no mapa
**Verifique**:
1. Coordenadas estão no formato correto [lng, lat] para GeoJSON
2. O tipo da geocerca está definido corretamente
3. A cor é um hex válido (ex: '#FF0000')

### Problema: Círculo com tamanho incorreto
**Solução**: O raio é em metros. Verifique se está sendo extraído corretamente da geometria.

### Problema: Polígono fechado incorretamente
**Solução**: O primeiro e último ponto devem ser idênticos para fechar o polígono.
