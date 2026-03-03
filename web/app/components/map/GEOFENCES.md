# Componentes de Geocercas

Documentação dos componentes React utilizados para gerenciamento e renderização de geocercas no mapa.

## Índice

- [DrawingControl](#drawingcontrol)
- [GeofenceLayer](#geofencelayer)
- [Exemplos de Uso](#exemplos-de-uso)

---

## DrawingControl

Componente para criação e edição de geocercas no mapa utilizando Leaflet.draw.

### Props

| Prop | Tipo | Descrição |
|------|------|-----------|
| `activeTool` | `DrawingTool` | Ferramenta ativa ('polygon', 'rectangle', 'circle') |
| `isDrawing` | `boolean` | Indica se está em modo de desenho |
| `onGeometryDrawn` | `(geometry: DrawnGeometry) => void` | Callback quando geometria é desenhada |
| `onDrawingStart` | `() => void` | Callback ao iniciar desenho (opcional) |
| `onDrawingStop` | `() => void` | Callback ao finalizar desenho (opcional) |
| `drawingLayerRef` | `React.MutableRefObject<L.Layer \| null>` | Ref para a camada desenhada |

### Tipos

```typescript
import { GeofenceType } from '../../types/geofence';

type DrawingTool = 'polygon' | 'rectangle' | 'circle';

interface DrawnGeometry {
  type: GeofenceType;
  coordinates: number[][] | number[];
  radius?: number; // apenas para círculos
}
```

### Funcionalidades

- **Desenho de Polígonos**: Crie áreas poligonais livres
- **Desenho de Retângulos**: Crie áreas retangulares
- **Desenho de Círculos**: Crie áreas circulares com raio definido
- **Edição**: Edite geometrias existentes
- **Exclusão**: Remova geometrias desenhadas

### Exemplo Básico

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
    console.log('Geometria desenhada:', geometry);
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

### Exemplo com Seleção de Ferramenta

```tsx
function MapWithToolSelection() {
  const [activeTool, setActiveTool] = useState<DrawingTool>('polygon');
  const [isDrawing, setIsDrawing] = useState(false);
  const drawingLayerRef = useRef<L.Layer | null>(null);
  const [drawnGeometry, setDrawnGeometry] = useState<DrawnGeometry | null>(null);

  const tools = [
    { id: 'polygon', label: 'Polígono', icon: '⬡' },
    { id: 'rectangle', label: 'Retângulo', icon: '▭' },
    { id: 'circle', label: 'Círculo', icon: '○' },
  ] as const;

  return (
    <div>
      {/* Barra de ferramentas */}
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
          Cancelar
        </button>
      </div>

      {/* Mapa */}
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

      {/* Preview da geometria */}
      {drawnGeometry && (
        <pre>{JSON.stringify(drawnGeometry, null, 2)}</pre>
      )}
    </div>
  );
}
```

---

## GeofenceLayer

Componente para renderização de uma geocerca no mapa.

### Props

| Prop | Tipo | Descrição |
|------|------|-----------|
| `geofence` | `Geofence` | Objeto da geocerca a ser renderizada |

### Tipos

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

### Funcionalidades

- **Renderização de Polígonos**: Converte coordenadas GeoJSON para Leaflet
- **Renderização de Círculos**: Suporte a geocercas circulares
- **Estilização**: Cores personalizáveis com transparência
- **Tooltip**: Exibe nome e status ao passar o mouse
- **Conversão de Coordenadas**: Automática GeoJSON [lng, lat] → Leaflet [lat, lng]

### Exemplo Básico

```tsx
import { MapContainer } from 'react-leaflet';
import { GeofenceLayer } from '@/app/components/map/GeofenceLayer';
import { Geofence, GeofenceType } from '@/app/types/geofence';

const geofence: Geofence = {
  id: '1',
  name: 'Área Restrita A',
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

### Exemplo com Múltiplas Geocercas

```tsx
import { MapContainer } from 'react-leaflet';
import { GeofenceLayer } from '@/app/components/map/GeofenceLayer';
import { Geofence, GeofenceType } from '@/app/types/geofence';

const geofences: Geofence[] = [
  {
    id: '1',
    name: 'Área Restrita A',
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
    color: '#EF4444', // Vermelho
    status: 'active',
  },
  {
    id: '2',
    name: 'Área de Operação B',
    type: GeofenceType.CIRCLE,
    geometry: {
      type: 'Point',
      coordinates: [-43.935, -19.915],
    },
    color: '#3B82F6', // Azul
    status: 'active',
  },
  {
    id: '3',
    name: 'Área de Manutenção',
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
    color: '#10B981', // Verde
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

## Exemplos de Uso

### Exemplo Completo: Criar e Visualizar Geocerca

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
      name: newGeofenceName || 'Nova Geocerca',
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
      {/* Painel de controle */}
      <div className="control-panel">
        <h3>Criar Geocerca</h3>
        
        <input
          type="text"
          placeholder="Nome da geocerca"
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
            ⬡ Polígono
          </button>
          <button
            onClick={() => {
              setActiveTool('rectangle');
              setIsDrawing(true);
            }}
            className={activeTool === 'rectangle' && isDrawing ? 'active' : ''}
          >
            ▭ Retângulo
          </button>
          <button
            onClick={() => {
              setActiveTool('circle');
              setIsDrawing(true);
            }}
            className={activeTool === 'circle' && isDrawing ? 'active' : ''}
          >
            ○ Círculo
          </button>
        </div>

        <button onClick={() => setIsDrawing(false)}>
          Cancelar Desenho
        </button>

        {/* Lista de geocercas */}
        <div className="geofence-list">
          <h4>Geocercas ({geofences.length})</h4>
          {geofences.map((g) => (
            <div key={g.id} className="geofence-item">
              <span style={{ color: g.color }}>●</span>
              {g.name}
            </div>
          ))}
        </div>
      </div>

      {/* Mapa */}
      <MapContainer
        center={[-19.9167, -43.9345]}
        zoom={13}
        style={{ height: '600px', flex: 1 }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="© OpenStreetMap"
        />

        {/* Componente de desenho */}
        <DrawingControl
          activeTool={activeTool}
          isDrawing={isDrawing}
          onGeometryDrawn={handleGeometryDrawn}
          onDrawingStart={() => setIsDrawing(true)}
          onDrawingStop={() => setIsDrawing(false)}
          drawingLayerRef={drawingLayerRef}
        />

        {/* Renderizar geocercas existentes */}
        {geofences.map((geofence) => (
          <GeofenceLayer key={geofence.id} geofence={geofence} />
        ))}
      </MapContainer>
    </div>
  );
}
```

### Exemplo: Edição de Geocerca Existente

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
        <h3>Editando: {geofence.name}</h3>
        <button onClick={() => setIsEditing(true)}>
          Editar Forma
        </button>
        <button onClick={onCancel}>
          Cancelar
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

### Exemplo: Filtro de Geocercas por Status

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
        <label>Filtrar por status:</label>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
        >
          <option value="all">Todas</option>
          <option value="active">Ativas</option>
          <option value="inactive">Inativas</option>
        </select>
        <span>Mostrando {filteredGeofences.length} de {geofences.length}</span>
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

## Notas de Implementação

### Leaflet.draw

O `DrawingControl` utiliza a biblioteca `leaflet-draw` para fornecer funcionalidades de desenho. Certifique-se de importar os estilos CSS:

```typescript
import 'leaflet-draw/dist/leaflet.draw.css';
import 'leaflet-draw';
```

### Conversão de Coordenadas

- **GeoJSON**: Usa formato `[longitude, latitude]`
- **Leaflet**: Usa formato `[latitude, longitude]`

O `GeofenceLayer` faz a conversão automaticamente ao renderizar.

### Cores

As cores são aplicadas com:
- **Preenchimento**: 30% de opacidade da cor base
- **Borda**: 20% mais escura que a cor base

### Performance

Para melhor performance com muitas geocercas:
- Use `React.memo` no componente pai
- Considere virtualização para listas grandes
- Utilize clustering se necessário

---

## Testes

Veja os testes E2E em [`cypress/e2e/map.cy.ts`](../cypress/e2e/map.cy.ts) para exemplos de como testar esses componentes.
