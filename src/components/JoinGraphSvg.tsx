import React from 'react';
import { JoinEdge, TableDef } from '../types/queryOpt';

interface JoinGraphSvgProps {
  tables: TableDef[];
  edges: JoinEdge[];
  highlightedTableIds?: string[];
  disconnectedComponents?: string[][];
  height?: number;
}

export const JoinGraphSvg: React.FC<JoinGraphSvgProps> = ({
  tables,
  edges,
  highlightedTableIds = [],
  disconnectedComponents = [],
  height = 300,
}) => {
  const width = 560;
  const cx = width / 2;
  const cy = height / 2;
  const radiusX = tables.length <= 2 ? 145 : tables.length <= 4 ? 165 : 185;
  const radiusY = tables.length <= 2 ? 0 : tables.length <= 4 ? 86 : 98;

  const positions = new Map<string, { x: number; y: number }>();
  tables.forEach((t, idx) => {
    if (tables.length === 1) {
      positions.set(t.id, { x: cx, y: cy });
    } else if (tables.length === 2) {
      positions.set(t.id, { x: idx === 0 ? cx - 140 : cx + 140, y: cy });
    } else {
      const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / tables.length;
      positions.set(t.id, {
        x: cx + radiusX * Math.cos(angle),
        y: cy + radiusY * Math.sin(angle),
      });
    }
  });

  const componentIndexMap = new Map<string, number>();
  disconnectedComponents.forEach((comp, idx) => {
    comp.forEach((id) => componentIndexMap.set(id, idx));
  });

  const isDisconnected = disconnectedComponents.length > 1;

  if (tables.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 border border-dashed border-slate-200 rounded-lg text-sm text-slate-500">
        Select at least two tables to render the join graph.
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto max-h-[340px] select-none"
        role="img"
        aria-label="Relational join graph showing selected tables and join selectivity edges"
      >
        {/* Subtle coordinate grid */}
        <defs>
          <pattern id="graph-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#f1f5f9" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={width} height={height} fill="url(#graph-grid)" rx="8" />

        {/* Edges */}
        {edges.map((edge) => {
          const p1 = positions.get(edge.leftTableId);
          const p2 = positions.get(edge.rightTableId);
          if (!p1 || !p2) return null;

          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2;
          const isHighlighted =
            highlightedTableIds.includes(edge.leftTableId) &&
            highlightedTableIds.includes(edge.rightTableId);

          return (
            <g key={edge.id}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={isHighlighted ? '#0284c7' : '#94a3b8'}
                strokeWidth={isHighlighted ? 2.5 : 1.75}
                strokeDasharray={isHighlighted ? undefined : '4 2'}
              />
              <rect
                x={mx - 44}
                y={my - 14}
                width={88}
                height={28}
                rx={4}
                fill="#ffffff"
                stroke={isHighlighted ? '#0284c7' : '#cbd5e1'}
                strokeWidth={1}
              />
              <text
                x={mx}
                y={my - 2}
                textAnchor="middle"
                className="fill-slate-700 text-[9.5px] font-mono font-medium"
              >
                f = {edge.selectivity}
              </text>
              <text
                x={mx}
                y={my + 9}
                textAnchor="middle"
                className="fill-slate-500 text-[8.5px] font-mono"
              >
                {edge.leftColumn}
              </text>
            </g>
          );
        })}

        {/* Table Nodes */}
        {tables.map((t) => {
          const pos = positions.get(t.id)!;
          const isHighlighted = highlightedTableIds.includes(t.id);
          const compIdx = componentIndexMap.get(t.id) ?? 0;
          const hasComponentWarning = isDisconnected && compIdx > 0;

          const strokeColor = hasComponentWarning
            ? '#dc2626'
            : isHighlighted
            ? '#0284c7'
            : '#2563eb';
          const fillColor = hasComponentWarning
            ? '#fef2f2'
            : isHighlighted
            ? '#e0f2fe'
            : '#eff6ff';

          return (
            <g key={t.id} transform={`translate(${pos.x}, ${pos.y})`}>
              <rect
                x={-58}
                y={-26}
                width={116}
                height={52}
                rx={6}
                fill={fillColor}
                stroke={strokeColor}
                strokeWidth={isHighlighted ? 2.25 : 1.5}
              />
              <text
                x={0}
                y={-6}
                textAnchor="middle"
                className="fill-slate-900 text-[11.5px] font-semibold"
                style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
              >
                {t.name} ({t.shortCode})
              </text>
              <text
                x={0}
                y={12}
                textAnchor="middle"
                className="fill-slate-600 text-[10px] font-mono tabular-nums"
              >
                {t.rows.toLocaleString()} rows
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
