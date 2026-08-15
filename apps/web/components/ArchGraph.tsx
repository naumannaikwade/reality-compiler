'use client';

import { useMemo } from 'react';
import type { Architecture, ArchComponent, ComponentType } from '@/lib/types';

const TYPE_COLOR: Record<ComponentType, string> = {
  event: '#a78bfa',
  processor: '#38bdf8',
  service: '#60a5fa',
  store: '#34d399',
  api: '#fbbf24',
  external: '#94a3b8',
};

const NODE_W = 196;
const NODE_H = 74;
const X_STEP = 300;
const Y_STEP = 116;

interface Positioned {
  comp: ArchComponent;
  x: number;
  y: number;
}

function layout(architecture: Architecture): { nodes: Positioned[]; width: number; height: number } {
  const { components, dependencies } = architecture;
  const byId = new Map(components.map((c) => [c.id, c]));
  const layer = new Map<string, number>();

  // BFS layering from sources (no incoming edges), honoring flow order as tiebreak.
  const incoming = new Map<string, number>();
  for (const c of components) incoming.set(c.id, 0);
  for (const d of dependencies) {
    if (byId.has(d.to)) incoming.set(d.to, (incoming.get(d.to) ?? 0) + 1);
  }

  const flowIndex = new Map(architecture.flow.map((id, i) => [id, i]));
  const queue = components
    .filter((c) => (incoming.get(c.id) ?? 0) === 0)
    .sort((a, b) => (flowIndex.get(a.id) ?? 99) - (flowIndex.get(b.id) ?? 99));

  const visited = new Set<string>();
  for (const c of queue) {
    layer.set(c.id, 0);
    visited.add(c.id);
  }

  let q = [...queue];
  while (q.length) {
    const next: ArchComponent[] = [];
    for (const node of q) {
      const deps = dependencies.filter((d) => d.from === node.id);
      for (const d of deps) {
        const target = byId.get(d.to);
        if (!target || visited.has(target.id)) continue;
        const candidate = (layer.get(node.id) ?? 0) + 1;
        layer.set(target.id, Math.max(layer.get(target.id) ?? 0, candidate));
        visited.add(target.id);
        next.push(target);
      }
    }
    q = next;
  }

  // Any unvisited (isolated) components go in a final layer.
  for (const c of components) {
    if (!layer.has(c.id)) layer.set(c.id, 0);
  }

  const byLayer = new Map<number, ArchComponent[]>();
  for (const c of components) {
    const l = layer.get(c.id) ?? 0;
    byLayer.set(l, [...(byLayer.get(l) ?? []), c]);
  }
  for (const [l, arr] of byLayer) {
    arr.sort((a, b) => (flowIndex.get(a.id) ?? 99) - (flowIndex.get(b.id) ?? 99));
  }

  const maxLayer = Math.max(...byLayer.keys());
  const nodes: Positioned[] = [];
  let maxY = 0;
  for (const [l, arr] of byLayer) {
    const totalHeight = arr.length * Y_STEP;
    arr.forEach((comp, i) => {
      const x = l * X_STEP;
      const y = i * Y_STEP + (i === 0 ? 0 : 0);
      nodes.push({ comp, x, y });
      maxY = Math.max(maxY, y + NODE_H);
    });
  }

  return { nodes, width: (maxLayer + 1) * X_STEP - (X_STEP - NODE_W), height: maxY + 20 };
}

export function ArchGraph({
  architecture,
  highlighted = new Set<string>(),
  compact = false,
  onSelect,
  selectedId,
}: {
  architecture: Architecture;
  highlighted?: Set<string>;
  compact?: boolean;
  onSelect?: (c: ArchComponent) => void;
  selectedId?: string | null;
}) {
  const { nodes, width, height } = useMemo(() => layout(architecture), [architecture]);
  const byId = useMemo(() => new Map(architecture.components.map((c) => [c.id, c])), [architecture]);

  const pos = (id: string) => nodes.find((n) => n.comp.id === id);

  return (
    <svg
      viewBox={`0 0 ${Math.max(width, 200)} ${Math.max(height, 120)}`}
      className="w-full"
      role="img"
      aria-label="Architecture graph"
    >
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 0 L 10 5 L 0 10 z" fill="#3b4a63" />
        </marker>
      </defs>

      {/* edges */}
      {architecture.dependencies.map((d, i) => {
        const from = pos(d.from);
        const to = pos(d.to);
        if (!from || !to) return null;
        const x1 = from.x + NODE_W;
        const y1 = from.y + NODE_H / 2;
        const x2 = to.x;
        const y2 = to.y + NODE_H / 2;
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2 - 12;
        return (
          <g key={i}>
            <path
              d={`M ${x1} ${y1} C ${x1 + (x2 - x1) / 2} ${y1}, ${x2 - (x2 - x1) / 2} ${y2}, ${x2} ${y2}`}
              fill="none"
              stroke="#3b4a63"
              strokeWidth={1.5}
              markerEnd="url(#arrow)"
            />
            {d.label && (
              <text x={mx} y={my} textAnchor="middle" className="fill-slate-500" fontSize={10} fontFamily="monospace">
                {d.label}
              </text>
            )}
          </g>
        );
      })}

      {/* nodes */}
      {nodes.map(({ comp, x, y }) => {
        const isSel = selectedId === comp.id;
        const isHi = highlighted.has(comp.id) || highlighted.has(comp.name);
        const color = TYPE_COLOR[comp.type] ?? '#94a3b8';
        const fileCount = comp.files.length;
        return (
          <g
            key={comp.id}
            transform={`translate(${x}, ${y})`}
            onClick={() => onSelect?.(comp)}
            style={{ cursor: onSelect ? 'pointer' : 'default' }}
          >
            {isHi && (
              <rect
                x={-4}
                y={-4}
                width={NODE_W + 8}
                height={NODE_H + 8}
                rx={12}
                fill="none"
                stroke={isHi ? '#f87171' : color}
                strokeWidth={2}
                className="animate-pulse"
              />
            )}
            <rect
              width={NODE_W}
              height={NODE_H}
              rx={10}
              fill={isSel ? '#16233a' : '#111827'}
              stroke={isSel || isHi ? color : '#223047'}
              strokeWidth={isSel || isHi ? 1.5 : 1}
            />
            <circle cx={16} cy={16} r={4.5} fill={color} />
            <text x={30} y={19} fontSize={13} fontWeight={600} fill="#e2e8f0" fontFamily="ui-sans-serif, system-ui">
              {comp.name}
            </text>
            <text x={12} y={38} fontSize={10} fill="#64748b" fontFamily="monospace">
              {comp.type.toUpperCase()}
            </text>
            <text x={12} y={56} fontSize={11} fill="#94a3b8" fontFamily="ui-sans-serif, system-ui">
              {comp.purpose.length > 38 ? comp.purpose.slice(0, 38) + '…' : comp.purpose}
            </text>
            {fileCount > 0 && (
              <text x={NODE_W - 12} y={20} textAnchor="end" fontSize={10} fill="#34d399" fontFamily="monospace">
                {fileCount} file{fileCount > 1 ? 's' : ''}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
