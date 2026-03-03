# DrawingControl

Componente para desenho de geocercas no mapa usando Leaflet.draw.

## Visão Geral

O `DrawingControl` integra a biblioteca Leaflet.draw com React Leaflet, permitindo a criação de geocercas em formato de polígono, retângulo ou círculo.

## Props

| Prop | Tipo | Obrigatório | Descrição |
|------|------|-------------|-----------|
| `activeTool` | `DrawingTool` | Sim | Ferramenta ativa: `'polygon'`, `'rectangle'`, `'circle'` ou `null` |
| `isDrawing` | `boolean` | Sim | Indica se está no modo de desenho |
| `onGeometryDrawn` | `(geometry: DrawnGeometry) => void` | Sim | Callback chamado quando uma forma é desenhada |
| `onDrawingStart` | `() => void` | Não | Callback chamado ao iniciar o desenho |
| `onDrawingStop` | `() => void` | Não | Callback chamado ao finalizar o desenho |
| `drawingLayerRef` | `React.MutableRefObject<L.Layer \| null>` | Sim | Ref para a camada de desenho atual |

## Tipos

```typescript
type DrawingTool = 'polygon' | 'rectangle' | 'circle' | null;

interface DrawnGeometry {
  type: GeofenceType;        // 'polygon' | 'circle'
  coordinates: number[][][] | number[];  // GeoJSON coordinates
  radius?: number;           // Apenas para círculos (metros)
}
```

## Exemplos de Uso

### Básico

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
    console.log('Geometria desenhada:', geometry);
    setDrawnGeometry(geometry);
  };

  return (
    <MapContainer>
      <DrawingControl
        activeTool={activeTool}
        isDrawing={isDrawing}
        onGeometryDrawn={handleGeometryDrawn}
        onDrawingStart={() => console.log('Iniciou desenho')}
        onDrawingStop={() => console.log('Finalizou desenho')}
        drawingLayerRef={drawingLayerRef}
      />
    </MapContainer>
  );
}
```

### Com Ferramentas de Seleção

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
      {/* Botões de ferramenta */}
      <div className="toolbar">
        <button onClick={() => startDrawing('polygon')}>
          Desenhar Polígono
        </button>
        <button onClick={() => startDrawing('rectangle')}>
          Desenhar Retângulo
        </button>
        <button onClick={() => startDrawing('circle')}>
          Desenhar Círculo
        </button>
        <button onClick={() => setIsDrawing(false)}>
          Cancelar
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

## Comportamentos

### Modo de Desenho

Quando `isDrawing` é `true` e `activeTool` está definido:
- O cursor muda para crosshair
- O usuário pode desenhar no mapa
- Após completar, `onGeometryDrawn` é chamado

### Validações

- **Polígono**: Não permite auto-interseção
- **Círculo**: Exibe raio em metros durante o desenho
- **Retângulo**: Exibe área durante o desenho

### Coordenadas

O componente converte automaticamente as coordenadas do Leaflet (lat, lng) para GeoJSON (lng, lat) e fecha polígonos se necessário.

## Edge Cases

### Cancelamento de Desenho

```tsx
// Se o usuário pressionar ESC ou cancelar
// Chame stopDrawing para limpar o estado
stopDrawing();

// Limpe a camada se necessário
if (drawingLayerRef.current) {
  drawingLayerRef.current.remove();
  drawingLayerRef.current = null;
}
```

### Múltiplos Desenhos

O componente automaticamente limpa desenhos anteriores ao criar um novo:

```typescript
// No código do componente
featureGroup.clearLayers(); // Limpa desenhos anteriores
```

### Edição de Formas

O DrawingControl suporta edição via Leaflet.draw:
- Clique duplo para editar vértices
- Arraste vértices para remodelar
- Botão delete para remover

## Estilos

O componente aplica estilos padrão:

```css
/* Cores dos desenhos */
color: #3B82F6;        /* Azul para desenho */
weight: 3;             /* Espessura da linha */
fillOpacity: 0.3;      /* Transparência do preenchimento */

/* Cursor */
.cursor-crosshair {    /* Durante o desenho */
  cursor: crosshair;
}
```

## Limitações

1. **Apenas uma forma por vez**: Não suporta múltiplas formas simultâneas
2. **Não persiste desenhos**: Desenhos são perdidos se não salvos
3. **Requer hook useDrawing**: Deve ser usado em conjunto com o hook

## Troubleshooting

### Problema: Desenho não aparece
**Solução**: Verifique se o `drawingLayerRef` está sendo passado corretamente

### Problema: Erro de tipos do Leaflet
**Solução**: O componente usa `@ts-expect-error` para lidar com incompatibilidades entre tipos do leaflet e leaflet-draw

### Problema: Cursor não muda
**Solução**: Verifique se as classes CSS do Tailwind estão disponíveis
