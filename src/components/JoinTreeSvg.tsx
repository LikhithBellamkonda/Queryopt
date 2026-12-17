import React from 'react';
import { JoinTreeNode } from '../types/queryOpt';

interface JoinTreeSvgProps {
  tree: JoinTreeNode;
  variant: 'optimal' | 'alternative' | 'trace';
  title?: string;
}

interface PositionedNode {
  node: JoinTreeNode;
  x: number;
  y: number;
  parentX?: number;
  parentY?: number;
  isRightLeaf?: boolean;
}

function getTreeDepth(node: JoinTreeNode): number {
  if (node.type === 'base') return 1;
  const ld = node.left ? getTreeDepth(node.left) : 0;
  const rd = node.right ? getTreeDepth(node.right) : 0;
  return 1 + Math.max(ld, rd);
}

export const JoinTreeSvg: React.FC<JoinTreeSvgProps> = ({ tree, variant, title }) => {
  const depth = getTreeDepth(tree);
  const levelHeight = 92;
  const topPad = 48;
  const bottomPad = 44;
  const height = Math.max(240, topPad + (depth - 1) * levelHeight + bottomPad);

  // Left-deep tree expands downward and leftward cleanly; allocate horizontal room proportionally
  const leafCount = depth;
  const stepX = 112;
  const width = Math.max(540, leafCount * stepX + 190);

  const positionedNodes: PositionedNode[] = [];

  // Deterministic non-overlapping placement for left-deep trees (and general binary trees)
  const placeNode = (
    node: JoinTreeNode,
    x: number,
    y: number,
    levelRemaining: number,
    parentX?: number,
    parentY?: number,
    isRightLeaf?: boolean
  ) => {
    positionedNodes.push({ node, x, y, parentX, parentY, isRightLeaf });
    if (node.type === 'join' && node.left && node.right) {
      const childY = y + levelHeight;
      const leftOffset = Math.max(92, levelRemaining * 32);
      const rightOffset = 104;
      placeNode(node.left, x - leftOffset, childY, Math.max(1, levelRemaining - 1), x, y, false);
      placeNode(node.right, x + rightOffset, childY, 1, x, y, true);
    }
  };

  const rootX = Math.max(260, width * 0.62);
  placeNode(tree, rootX, topPad, depth);

  // Normalize x coordinates so nothing clips on left/right
  const minX = Math.min(...positionedNodes.map((p) => p.x));
  const maxX = Math.max(...positionedNodes.map((p) => p.x));
  const actualWidth = Math.max(540, maxX - minX + 200);
  const shiftX = 100 - minX;

  const isOptimal = variant === 'optimal';
  const isAlt = variant === 'alternative';

  const rootBorderColor = isOptimal
    ? '#16a34a'
    : isAlt
    ? '#ea580c'
    : '#0284c7';
  const rootBgColor = isOptimal
    ? '#ecfdf5'
    : isAlt
    ? '#fff7ed'
    : '#f0f9ff';

  return (
    <div className="w-full">
      {title && (
        <div className="flex items-center justify-between mb-2 text-xs text-slate-600">
          <span className="font-medium text-slate-800">{title}</span>
          <span className="font-mono tabular-nums">
            Total Cost: {tree.cumulativeCost.toLocaleString()} units
          </span>
        </div>
      )}

      <div className="w-full overflow-x-auto border border-slate-200 rounded-lg bg-white">
        <svg
          viewBox={`0 0 ${actualWidth} ${height}`}
          className="w-full h-auto min-w-[460px] max-h-[420px] select-none"
          role="img"
          aria-label={`Join execution tree (${variant})`}
        >
          {/* Edges first */}
          {positionedNodes.map((p) => {
            if (p.parentX === undefined || p.parentY === undefined) return null;
            const x1 = p.parentX + shiftX;
            const y1 = p.parentY + 26;
            const x2 = p.x + shiftX;
            const y2 = p.y - 24;
            const midY = (y1 + y2) / 2;

            return (
              <g key={`edge_${p.node.id}`}>
                <path
                  d={`M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`}
                  fill="none"
                  stroke={isOptimal ? '#16a34a' : isAlt ? '#ea580c' : '#94a3b8'}
                  strokeWidth={1.75}
                />
              </g>
            );
          })}

          {/* Nodes */}
          {positionedNodes.map((p, idx) => {
            const x = p.x + shiftX;
            const y = p.y;
            const isRoot = idx === 0;
            const isBase = p.node.type === 'base';

            // PRD Module 5 Color Legend:
            // Blue for base relations, Grey for intermediate results,
            // Green for selected optimal plan root, Orange for alternative plan root
            let fill = '#f1f5f9';
            let stroke = '#64748b';
            let tagText = 'Intermediate ⋈';
            let tagColor = '#475569';

            if (isBase) {
              fill = '#eff6ff';
              stroke = '#2563eb';
              tagText = 'Base Table';
              tagColor = '#1d4ed8';
            } else if (isRoot) {
              fill = rootBgColor;
              stroke = rootBorderColor;
              tagText = isOptimal
                ? 'Optimal Plan'
                : isAlt
                ? 'Alternative Plan'
                : 'Active Join';
              tagColor = isOptimal ? '#15803d' : isAlt ? '#c2410c' : '#0369a1';
            }

            const boxW = isBase ? 132 : 164;
            const boxH = isBase ? 50 : 58;

            return (
              <g key={p.node.id} transform={`translate(${x}, ${y})`}>
                <rect
                  x={-boxW / 2}
                  y={-boxH / 2}
                  width={boxW}
                  height={boxH}
                  rx={6}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isRoot ? 2 : 1.5}
                />
                <text
                  x={0}
                  y={-boxH / 2 + 13}
                  textAnchor="middle"
                  fill={tagColor}
                  className="text-[9px] font-semibold"
                >
                  {tagText}
                </text>
                <text
                  x={0}
                  y={3}
                  textAnchor="middle"
                  className="fill-slate-900 text-[11px] font-semibold"
                  style={{ fontFamily: 'Plus Jakarta Sans, sans-serif' }}
                >
                  {isBase ? `${p.node.label} (${p.node.shortLabel})` : `⋈  ${p.node.label}`}
                </text>
                <text
                  x={0}
                  y={19}
                  textAnchor="middle"
                  className="fill-slate-600 text-[9.5px] font-mono tabular-nums"
                >
                  {isBase
                    ? `${p.node.estimatedRows.toLocaleString()} rows`
                    : `${p.node.estimatedRows.toLocaleString()} rows · +${p.node.joinCost.toLocaleString()}`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Explicit dual-coded color + text legend per PRD & Accessibility rules */}
      <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-blue-50 border border-blue-600 inline-block" />
          Base Relation (Blue)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-slate-100 border border-slate-500 inline-block" />
          Intermediate Result (Grey)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-emerald-50 border border-emerald-600 inline-block" />
          Selected Optimal Plan (Green)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-3 rounded-sm bg-orange-50 border border-orange-600 inline-block" />
          Alternative Plan (Orange)
        </span>
      </div>
    </div>
  );
};
