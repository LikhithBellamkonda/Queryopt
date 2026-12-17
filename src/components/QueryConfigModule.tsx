import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Plus, Trash2, Play, RotateCcw } from 'lucide-react';
import { SAMPLE_QUERIES, TABLE_CATALOG } from '../data/schemas';
import { parseSqlQuery } from '../engine/sqlParser';
import {
  JoinAlgorithm,
  JoinEdge,
  SampleQueryPreset,
  TableDef,
  ValidationResult,
} from '../types/queryOpt';
import { JoinGraphSvg } from './JoinGraphSvg';

interface QueryConfigModuleProps {
  activePresetId: string;
  sql: string;
  tables: TableDef[];
  edges: JoinEdge[];
  algorithm: JoinAlgorithm;
  validation: ValidationResult;
  onSelectPreset: (preset: SampleQueryPreset) => void;
  onUpdateConfig: (next: {
    sql?: string;
    tables?: TableDef[];
    edges?: JoinEdge[];
    algorithm?: JoinAlgorithm;
  }) => void;
  onRunAndInspectStudio: () => void;
}

export const QueryConfigModule: React.FC<QueryConfigModuleProps> = ({
  activePresetId,
  sql,
  tables,
  edges,
  algorithm,
  validation,
  onSelectPreset,
  onUpdateConfig,
  onRunAndInspectStudio,
}) => {
  const [sqlDraft, setSqlDraft] = useState(sql);
  const [parseFeedback, setParseFeedback] = useState<{
    type: 'success' | 'error';
    messages: string[];
  } | null>(null);

  const [newEdgeLeft, setNewEdgeLeft] = useState(tables[0]?.id ?? '');
  const [newEdgeRight, setNewEdgeRight] = useState(tables[1]?.id ?? '');
  const [newEdgeSel, setNewEdgeSel] = useState('0.0001');

  // Keep draft synced when preset changes
  React.useEffect(() => {
    setSqlDraft(sql);
    setParseFeedback(null);
  }, [sql]);

  React.useEffect(() => {
    if (tables.length >= 2) {
      if (!tables.some((t) => t.id === newEdgeLeft)) setNewEdgeLeft(tables[0].id);
      if (!tables.some((t) => t.id === newEdgeRight)) setNewEdgeRight(tables[1].id);
    }
  }, [tables, newEdgeLeft, newEdgeRight]);

  const handleApplySql = () => {
    const parsed = parseSqlQuery(sqlDraft, TABLE_CATALOG, edges);
    if (!parsed.success) {
      setParseFeedback({ type: 'error', messages: parsed.errors });
      return;
    }

    const nextTables = parsed.tableIds
      .map((id) => tables.find((t) => t.id === id) ?? TABLE_CATALOG.find((t) => t.id === id)!)
      .filter(Boolean);

    onUpdateConfig({
      sql: sqlDraft,
      tables: nextTables,
      edges: parsed.edges,
    });

    setParseFeedback({
      type: 'success',
      messages: [
        `Parsed ${nextTables.length} tables and ${parsed.edges.length} join predicates.`,
        ...parsed.warnings,
      ],
    });
  };

  const handleToggleTable = (catalogTable: TableDef) => {
    const exists = tables.some((t) => t.id === catalogTable.id);
    if (exists) {
      if (tables.length <= 2) return;
      const nextTables = tables.filter((t) => t.id !== catalogTable.id);
      const nextEdges = edges.filter(
        (e) => e.leftTableId !== catalogTable.id && e.rightTableId !== catalogTable.id
      );
      onUpdateConfig({ tables: nextTables, edges: nextEdges });
    } else {
      if (tables.length >= 7) return;
      const nextTables = [...tables, { ...catalogTable }];
      onUpdateConfig({ tables: nextTables });
    }
  };

  const handleRowChange = (tableId: string, rawVal: string) => {
    const num = Math.max(10, Math.min(10000000, Number(rawVal) || 100));
    const nextTables = tables.map((t) => (t.id === tableId ? { ...t, rows: num } : t));
    onUpdateConfig({ tables: nextTables });
  };

  const handleEdgeSelectivityChange = (edgeId: string, rawVal: string) => {
    const val = Math.max(0.000001, Math.min(1, Number(rawVal) || 0.001));
    const nextEdges = edges.map((e) => (e.id === edgeId ? { ...e, selectivity: val } : e));
    onUpdateConfig({ edges: nextEdges });
  };

  const handleRemoveEdge = (edgeId: string) => {
    onUpdateConfig({ edges: edges.filter((e) => e.id !== edgeId) });
  };

  const handleAddEdge = () => {
    if (!newEdgeLeft || !newEdgeRight || newEdgeLeft === newEdgeRight) return;
    const duplicate = edges.some(
      (e) =>
        (e.leftTableId === newEdgeLeft && e.rightTableId === newEdgeRight) ||
        (e.leftTableId === newEdgeRight && e.rightTableId === newEdgeLeft)
    );
    if (duplicate) return;

    const leftT = tables.find((t) => t.id === newEdgeLeft);
    const rightT = tables.find((t) => t.id === newEdgeRight);
    if (!leftT || !rightT) return;

    const sel = Math.max(0.000001, Math.min(1, Number(newEdgeSel) || 0.0001));
    const newEdge: JoinEdge = {
      id: `edge_${newEdgeLeft}_${newEdgeRight}_${Date.now()}`,
      leftTableId: newEdgeLeft,
      rightTableId: newEdgeRight,
      leftColumn: leftT.primaryKey,
      rightColumn: leftT.primaryKey,
      selectivity: sel,
    };
    onUpdateConfig({ edges: [...edges, newEdge] });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Query & Schema Configuration</h1>
          <p className="mt-1 text-sm text-slate-600">
            Select predefined test cases, edit SQL queries directly, or adjust table row counts
            and join selectivities.
          </p>
        </div>
        <button
          type="button"
          onClick={onRunAndInspectStudio}
          disabled={!validation.isValid}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-4 h-4" />
          Open DP Execution Studio
        </button>
      </div>

      {/* Sample Query Presets */}
      <div>
        <h2 className="text-sm font-semibold text-slate-900 mb-3">
          Sample Queries & Test Cases
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {SAMPLE_QUERIES.map((preset) => {
            const isActive = preset.id === activePresetId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-sky-50/70 border-sky-500'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <span className={isActive ? 'text-sky-700 font-medium' : ''}>
                    {preset.testCaseLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{preset.category}</span>
                </div>
                <div className="mt-1 text-sm font-semibold text-slate-900">{preset.title}</div>
                <p className="mt-1 text-xs text-slate-600 line-clamp-2">{preset.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* SQL Editor + Live Join Graph Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <label htmlFor="sql-editor" className="text-sm font-semibold text-slate-900">
                SQL Join Query Input
              </label>
              <span className="text-xs text-slate-500">Supports FROM, JOIN ... ON, WHERE</span>
            </div>
            <textarea
              id="sql-editor"
              value={sqlDraft}
              onChange={(e) => setSqlDraft(e.target.value)}
              rows={7}
              spellCheck={false}
              className="w-full p-3 rounded-md border border-slate-200 bg-slate-50 font-mono text-xs text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            {parseFeedback && (
              <div
                className={`mt-2.5 p-2.5 rounded-md text-xs flex items-start gap-2 ${
                  parseFeedback.type === 'error'
                    ? 'bg-red-50 text-red-800 border border-red-200'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                }`}
              >
                {parseFeedback.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  {parseFeedback.messages.map((m, idx) => (
                    <div key={idx}>{m}</div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-slate-600">Cost Model:</span>
              <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5">
                {(
                  [
                    { id: 'nested_loop', label: 'Nested-Loop' },
                    { id: 'hash', label: 'Hash Join' },
                    { id: 'sort_merge', label: 'Sort-Merge' },
                  ] as const
                ).map((alg) => (
                  <button
                    key={alg.id}
                    type="button"
                    onClick={() => onUpdateConfig({ algorithm: alg.id })}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      algorithm === alg.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {alg.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSqlDraft(sql)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Revert
              </button>
              <button
                type="button"
                onClick={handleApplySql}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
              >
                Parse & Apply SQL
              </button>
            </div>
          </div>
        </div>

        {/* Join Graph Visualization */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-sm font-semibold text-slate-900">
                Query Join Graph Representation
              </h2>
              <span
                className={`text-xs font-medium ${
                  validation.isValid ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {validation.isValid ? 'Connected Graph · Valid' : 'Disconnected Graph · Invalid'}
              </span>
            </div>
            <JoinGraphSvg
              tables={tables}
              edges={edges}
              disconnectedComponents={validation.connectedComponents}
              height={265}
            />
          </div>

          {!validation.isValid && (
            <div className="mt-3 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
              {validation.errors.map((err, i) => (
                <p key={i}>{err}</p>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Table Statistics & Selectivity Editors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Selected Tables & Statistics */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Relational Tables & Cardinalities
              </h2>
              <p className="text-xs text-slate-500">
                Select 2–7 tables and edit row counts to observe how table sizes shift DP choices.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {tables.length}/7 active
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Include</th>
                  <th className="py-2 pr-3 font-medium">Table</th>
                  <th className="py-2 pr-3 font-medium">Primary Key</th>
                  <th className="py-2 text-right font-medium">Row Count (|R|)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {TABLE_CATALOG.map((cat) => {
                  const activeTable = tables.find((t) => t.id === cat.id);
                  const isSelected = Boolean(activeTable);
                  return (
                    <tr key={cat.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          disabled={
                            (isSelected && tables.length <= 2) ||
                            (!isSelected && tables.length >= 7)
                          }
                          onChange={() => handleToggleTable(cat)}
                          aria-label={`Include table ${cat.name}`}
                          className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500 cursor-pointer"
                        />
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="font-medium text-slate-900">
                          {cat.name}{' '}
                          <span className="font-mono text-slate-500">({cat.shortCode})</span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[200px]">
                          {cat.columns.join(', ')}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-600">{cat.primaryKey}</td>
                      <td className="py-2.5 text-right">
                        {isSelected && activeTable ? (
                          <input
                            type="number"
                            min={10}
                            max={10000000}
                            step={100}
                            value={activeTable.rows}
                            onChange={(e) => handleRowChange(cat.id, e.target.value)}
                            aria-label={`${cat.name} row count`}
                            className="w-28 px-2 py-1 text-right font-mono tabular-nums border border-slate-200 rounded bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                          />
                        ) : (
                          <span className="font-mono tabular-nums text-slate-400">
                            {cat.rows.toLocaleString()}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Join Predicates & Selectivity Editor */}
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Join Relationships & Selectivity Factors
            </h2>
            <p className="text-xs text-slate-500 mb-3">
              Configure valid join edges and selectivity f ∈ (0, 1] used in |L ⋈ R| = |L| × |R| × f.
            </p>

            {edges.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-slate-200 rounded-lg text-xs text-slate-500">
                No join predicates defined. Add an edge below to connect tables.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border-t border-b border-slate-200">
                {edges.map((edge) => {
                  const leftT = TABLE_CATALOG.find((t) => t.id === edge.leftTableId);
                  const rightT = TABLE_CATALOG.find((t) => t.id === edge.rightTableId);
                  return (
                    <div
                      key={edge.id}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">
                          {leftT?.name ?? edge.leftTableId} ⋈ {rightT?.name ?? edge.rightTableId}
                        </span>
                        <div className="font-mono text-[11px] text-slate-500">
                          {edge.leftColumn} = {edge.rightColumn}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <label className="text-slate-500 font-mono" htmlFor={`sel-${edge.id}`}>
                          f =
                        </label>
                        <input
                          id={`sel-${edge.id}`}
                          type="number"
                          min={0.000001}
                          max={1}
                          step={0.0001}
                          value={edge.selectivity}
                          onChange={(e) => handleEdgeSelectivityChange(edge.id, e.target.value)}
                          className="w-24 px-2 py-1 text-right font-mono tabular-nums border border-slate-200 rounded bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveEdge(edge.id)}
                          aria-label={`Remove join edge ${leftT?.name} and ${rightT?.name}`}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Add Edge Controls */}
          <div className="mt-4 pt-4 border-t border-slate-100">
            <div className="text-xs font-medium text-slate-700 mb-2">Add Join Edge</div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={newEdgeLeft}
                onChange={(e) => setNewEdgeLeft(e.target.value)}
                aria-label="Left table for new join edge"
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-slate-800"
              >
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.shortCode})
                  </option>
                ))}
              </select>
              <span className="text-xs text-slate-500 font-mono">⋈</span>
              <select
                value={newEdgeRight}
                onChange={(e) => setNewEdgeRight(e.target.value)}
                aria-label="Right table for new join edge"
                className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white text-slate-800"
              >
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.shortCode})
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={0.000001}
                max={1}
                step={0.0001}
                value={newEdgeSel}
                onChange={(e) => setNewEdgeSel(e.target.value)}
                aria-label="Selectivity for new join edge"
                className="w-24 px-2 py-1.5 text-xs font-mono tabular-nums border border-slate-200 rounded-md bg-white text-slate-900"
              />
              <button
                type="button"
                onClick={handleAddEdge}
                disabled={!newEdgeLeft || !newEdgeRight || newEdgeLeft === newEdgeRight}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 rounded-md cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Edge
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
