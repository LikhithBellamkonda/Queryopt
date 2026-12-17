import React from 'react';
import { ArrowRight, CheckCircle2, AlertTriangle, Play, GitBranch, Table2, BarChart3, BookOpen, Sliders } from 'lucide-react';
import { OptimizationResult } from '../types/queryOpt';
import { JoinGraphSvg } from './JoinGraphSvg';
import { JoinTreeSvg } from './JoinTreeSvg';

export type ModuleId =
  | 'dashboard'
  | 'query_config'
  | 'dp_studio'
  | 'dp_table'
  | 'join_trees'
  | 'cost_comparison'
  | 'algorithm_analysis';

interface OverviewDashboardProps {
  result: OptimizationResult;
  sql: string;
  presetTitle: string;
  onNavigate: (moduleId: ModuleId) => void;
}

export const OverviewDashboard: React.FC<OverviewDashboardProps> = ({
  result,
  sql,
  presetTitle,
  onNavigate,
}) => {
  const { metrics, isValid, validation, optimalState, tables, edges, algorithm } = result;

  const algoLabel =
    algorithm === 'nested_loop'
      ? 'Nested-Loop Join'
      : algorithm === 'hash'
      ? 'Grace Hash Join'
      : 'Sort-Merge Join';

  const quickModules: {
    id: ModuleId;
    title: string;
    desc: string;
    actionLabel: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'query_config',
      title: '01. Query & Schema Configuration',
      desc: 'Edit SQL joins, toggle tables, adjust row cardinalities, and tune edge selectivities.',
      actionLabel: 'Configure Query',
      icon: <Sliders className="w-4 h-4 text-sky-700" />,
    },
    {
      id: 'dp_studio',
      title: '02. DP Execution Studio',
      desc: 'Step forward and backward through subset generation, candidate costs, and backtracking.',
      actionLabel: 'Launch Studio',
      icon: <Play className="w-4 h-4 text-sky-700" />,
    },
    {
      id: 'dp_table',
      title: '03. DP Memoization Table',
      desc: 'Inspect Best[S] entries, subproblem reuse counts, and candidate transition formulas.',
      actionLabel: 'Inspect DP Table',
      icon: <Table2 className="w-4 h-4 text-sky-700" />,
    },
    {
      id: 'join_trees',
      title: '04. Join Tree Visualizer',
      desc: 'Compare the optimal left-deep execution tree against alternative valid join orders.',
      actionLabel: 'View Join Trees',
      icon: <GitBranch className="w-4 h-4 text-sky-700" />,
    },
    {
      id: 'cost_comparison',
      title: '05. Cost Comparison Dashboard',
      desc: 'Benchmark optimal cost, SQL baseline order, worst valid plan, and intermediate sizes.',
      actionLabel: 'Compare Costs',
      icon: <BarChart3 className="w-4 h-4 text-sky-700" />,
    },
    {
      id: 'algorithm_analysis',
      title: '06. Algorithm & Complexity Analysis',
      desc: 'Review optimal substructure, recurrence relation, and DP vs. exhaustive O(n!) scaling.',
      actionLabel: 'Read Analysis',
      icon: <BookOpen className="w-4 h-4 text-sky-700" />,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header Summary Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-6 border-b border-slate-200">
        <div className="max-w-3xl">
          <p className="text-xs font-medium text-slate-500 mb-1">
            Advanced Algorithms · Dynamic Programming Join Ordering
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
            Intelligent Database Query Optimization Simulator
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Explore how cost-based Dynamic Programming decomposes multi-table join ordering into
            reusable subproblems, evaluates candidate transitions, and reconstructs the minimum-cost
            left-deep execution tree.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('dp_studio')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Step Through DP Trace
          </button>
          <button
            type="button"
            onClick={() => onNavigate('query_config')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Edit Query
          </button>
        </div>
      </div>

      {/* Status Notice */}
      {!isValid ? (
        <div className="flex items-start gap-3 p-4 rounded-lg border border-red-200 bg-red-50 text-red-900">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold">Optimization Blocked — Invalid Join Configuration</p>
            <ul className="mt-1 list-disc list-inside text-red-800 space-y-0.5">
              {validation.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-3 rounded-lg border border-emerald-200 bg-emerald-50/70 text-emerald-950 text-sm">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="font-medium">
              Optimal Plan Ready — {presetTitle}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs text-emerald-800 font-mono tabular-nums">
            <span>{algoLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{metrics.optimizerTimeMs} ms optimizer runtime</span>
          </div>
        </div>
      )}

      {/* 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Selected Tables & Edges</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {tables.length} tables · {edges.length} joins
          </div>
          <div className="mt-1 text-xs text-slate-500 truncate">
            {tables.map((t) => t.shortCode).join(', ')}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Candidate Join Plans</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {isValid ? metrics.validExhaustivePlans.toLocaleString() : '0'}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {isValid ? `${metrics.dpStatesEvaluated} DP states evaluated` : 'Requires connected graph'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Optimal Estimated Cost</div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-700 font-mono tabular-nums">
            {isValid ? metrics.optimalCost.toLocaleString() : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono truncate">
            {optimalState ? optimalState.planExpression : 'No valid plan'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Savings vs. Worst Valid Plan</div>
          <div className="mt-1.5 text-2xl font-bold text-sky-700 font-mono tabular-nums">
            {isValid ? `${metrics.savingsVsWorstPercent}%` : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {isValid
              ? `${metrics.savingsVsSqlPercent}% vs. SQL order`
              : 'Fix disconnected edges'}
          </div>
        </div>
      </div>

      {/* Main Preview Split: Join Graph + Optimal Plan Tree */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-base font-semibold text-slate-900">Active Query & Join Graph</h2>
              <span className="text-xs text-slate-500 font-mono">
                {tables.length} nodes / {edges.length} predicates
              </span>
            </div>
            <pre className="p-3 rounded-md bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 overflow-x-auto leading-relaxed mb-4">
              {sql}
            </pre>
          </div>
          <JoinGraphSvg
            tables={tables}
            edges={edges}
            disconnectedComponents={validation.connectedComponents}
            height={250}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-base font-semibold text-slate-900">
                Selected Optimal Execution Tree
              </h2>
              <span className="text-xs text-emerald-700 font-medium">
                {optimalState ? 'Minimum Cost Found' : 'Unavailable'}
              </span>
            </div>
            {optimalState ? (
              <JoinTreeSvg
                tree={optimalState.tree}
                variant="optimal"
                title={`Optimal Plan: ${optimalState.planExpression}`}
              />
            ) : (
              <div className="h-64 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-lg p-6 text-sm text-slate-500">
                <p className="font-medium text-slate-700">No Valid Execution Tree</p>
                <p className="mt-1 max-w-sm">
                  The current query has a disconnected join graph. Open Query Configuration to add a
                  connecting join predicate.
                </p>
              </div>
            )}
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Estimated costs are deterministic block I/O units, distinct from wall-clock time.</span>
            <button
              type="button"
              onClick={() => onNavigate('join_trees')}
              className="text-sky-700 hover:text-sky-800 font-medium inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Compare trees <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Quick Module Directory */}
      <div>
        <h2 className="text-base font-semibold text-slate-900 mb-3">Simulator Modules</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {quickModules.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => onNavigate(mod.id)}
              className="text-left bg-white border border-slate-200 hover:border-sky-300 rounded-lg p-4 transition-colors flex flex-col justify-between gap-3 cursor-pointer group"
            >
              <div>
                <div className="flex items-center gap-2">
                  {mod.icon}
                  <h3 className="text-sm font-semibold text-slate-900 group-hover:text-sky-700 transition-colors">
                    {mod.title}
                  </h3>
                </div>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{mod.desc}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-700">
                {mod.actionLabel} <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
