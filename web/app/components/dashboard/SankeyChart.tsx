'use client';

import React, { useMemo, useRef, useState, useEffect } from 'react';
import {
  sankey,
  sankeyLinkHorizontal,
  type SankeyLink,
  type SankeyNode,
} from 'd3-sankey';

interface SankeyFlow {
  originGeofenceId: number;
  originName: string;
  destinationGeofenceId: number;
  destinationName: string;
  tripCount: number;
  avgTravelTimeSecs: number;
}

interface SankeyChartProps {
  flows: SankeyFlow[];
  height?: number;
}

interface NodeDatum {
  id: string;
  name: string;
  side: 'origin' | 'destination';
}

interface LinkDatum {
  source: number;
  target: number;
  value: number;
  avgTravelTimeSecs: number;
}

type LaidOutNode = SankeyNode<NodeDatum, LinkDatum>;
type LaidOutLink = SankeyLink<NodeDatum, LinkDatum>;

const ORIGIN_COLOR = '#3B82F6';
const DEST_COLOR = '#10B981';

export function SankeyChart({ flows, height = 400 }: SankeyChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [hoveredLink, setHoveredLink] = useState<number | null>(null);

  // Responsive width via ResizeObserver
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setWidth(entry.contentRect.width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const sankeyData = useMemo(() => {
    if (!flows.length) return null;

    const nodeMap = new Map<string, NodeDatum>();
    const links: LinkDatum[] = [];

    for (const f of flows) {
      const originId = `origin-${f.originGeofenceId}`;
      const destId = `dest-${f.destinationGeofenceId}`;

      if (!nodeMap.has(originId)) {
        nodeMap.set(originId, { id: originId, name: f.originName, side: 'origin' });
      }
      if (!nodeMap.has(destId)) {
        nodeMap.set(destId, { id: destId, name: f.destinationName, side: 'destination' });
      }
    }

    const nodesArray = Array.from(nodeMap.values());
    const nodeIndex = new Map(nodesArray.map((n, i) => [n.id, i]));

    for (const f of flows) {
      links.push({
        source: nodeIndex.get(`origin-${f.originGeofenceId}`)!,
        target: nodeIndex.get(`dest-${f.destinationGeofenceId}`)!,
        value: f.tripCount,
        avgTravelTimeSecs: f.avgTravelTimeSecs,
      });
    }

    const maxMargin = Math.floor(width * 0.25);
    const margin = { top: 20, right: Math.min(160, maxMargin), bottom: 20, left: Math.min(160, maxMargin) };
    const innerWidth = Math.max(margin.left + 40, width - margin.right);

    const generator = sankey<NodeDatum, LinkDatum>()
      .nodeId((d) => d.id)
      .nodeWidth(20)
      .nodePadding(16)
      .extent([
        [margin.left, margin.top],
        [innerWidth, height - margin.bottom],
      ]);

    // d3-sankey mutates inputs — clone nodes/links to isolated SankeyNode/SankeyLink
    // shapes so the generator can attach layout properties (x0, y0, width, ...).
    const graphNodes: LaidOutNode[] = nodesArray.map((n) => ({ ...n }));
    const graphLinks: LaidOutLink[] = links.map((l) => ({ ...l }));

    return generator({ nodes: graphNodes, links: graphLinks });
  }, [flows, width, height]);

  if (!flows.length) {
    return (
      <div className="flex items-center justify-center h-64 text-gray-500 text-sm">
        Nenhum dado de viagem disponível para o período selecionado.
      </div>
    );
  }

  if (!sankeyData) return null;

  const { nodes, links } = sankeyData;

  return (
    <div ref={containerRef} className="w-full">
      <div role="img" aria-label="Gráfico Sankey mostrando fluxo de viagens entre pontos de carga e descarga">
        <svg width={width} height={height} className="w-full">
          {/* Links */}
          <g>
            {links.map((link, i) => {
              // After layout, source/target are resolved to LaidOutNode objects
              // (see d3-sankey docs). Narrow here so we can read node.name safely.
              const sourceNode = link.source as LaidOutNode;
              const targetNode = link.target as LaidOutNode;
              const pathGenerator = sankeyLinkHorizontal<NodeDatum, LinkDatum>();
              const path = pathGenerator(link);
              if (!path) return null;
              const isHovered = hoveredLink === i;
              return (
                <path
                  key={i}
                  d={path}
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth={Math.max(1, link.width ?? 0)}
                  strokeOpacity={isHovered ? 0.6 : 0.25}
                  className="transition-opacity cursor-pointer"
                  onMouseEnter={() => setHoveredLink(i)}
                  onMouseLeave={() => setHoveredLink(null)}
                  onFocus={() => setHoveredLink(i)}
                  onBlur={() => setHoveredLink(null)}
                  tabIndex={0}
                  role="graphics-symbol"
                  aria-label={`${sourceNode.name} para ${targetNode.name}: ${link.value} viagens, tempo médio ${Math.round(link.avgTravelTimeSecs / 60)} minutos`}
                >
                  <title>
                    {`${sourceNode.name} → ${targetNode.name}\n${link.value} viagens\nTempo médio: ${Math.round(link.avgTravelTimeSecs / 60)} min`}
                  </title>
                </path>
              );
            })}
          </g>

          {/* Nodes */}
          <g>
            {nodes.map((node, i) => {
              const color = node.side === 'origin' ? ORIGIN_COLOR : DEST_COLOR;
              const isOrigin = node.side === 'origin';
              const nodeLinks: LaidOutLink[] = isOrigin
                ? (node.sourceLinks ?? [])
                : (node.targetLinks ?? []);
              const totalTrips = nodeLinks.reduce((sum, l) => sum + l.value, 0);
              const nodeHeight = Math.max(1, (node.y1 ?? 0) - (node.y0 ?? 0));

              return (
                <g key={i}>
                  <rect
                    x={node.x0}
                    y={node.y0}
                    width={(node.x1 || 0) - (node.x0 || 0)}
                    height={nodeHeight}
                    fill={color}
                    rx={3}
                    tabIndex={0}
                    role="graphics-symbol"
                    aria-label={`${node.name}: ${totalTrips} viagens`}
                  >
                    <title>{`${node.name}\n${totalTrips} viagens`}</title>
                  </rect>
                  <text
                    x={isOrigin ? (node.x0 || 0) - 8 : (node.x1 || 0) + 8}
                    y={((node.y0 || 0) + (node.y1 || 0)) / 2}
                    dy="0.35em"
                    textAnchor={isOrigin ? 'end' : 'start'}
                    className="text-xs fill-gray-700 font-medium"
                  >
                    {node.name} ({totalTrips})
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Accessible data table */}
      <details className="mt-4">
        <summary className="text-sm text-gray-500 cursor-pointer hover:text-gray-700">
          Ver dados em formato de tabela
        </summary>
        <table className="mt-2 w-full text-sm border border-gray-200 rounded">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 py-2 text-left font-medium text-gray-600">Origem</th>
              <th className="px-3 py-2 text-left font-medium text-gray-600">Destino</th>
              <th className="px-3 py-2 text-right font-medium text-gray-600">Viagens</th>
              <th className="px-3 py-2 text-right font-medium text-gray-600">Tempo Médio</th>
            </tr>
          </thead>
          <tbody>
            {flows.map((f, i) => (
              <tr key={i} className="border-t border-gray-100">
                <td className="px-3 py-2">{f.originName}</td>
                <td className="px-3 py-2">{f.destinationName}</td>
                <td className="px-3 py-2 text-right">{f.tripCount}</td>
                <td className="px-3 py-2 text-right">{Math.round(f.avgTravelTimeSecs / 60)} min</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
