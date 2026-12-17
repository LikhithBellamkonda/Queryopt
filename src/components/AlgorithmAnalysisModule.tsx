import React from 'react';
import { BLOCK_SIZE_TUPLES } from '../data/schemas';
import { factorial } from '../engine/dpOptimizer';
import { OptimizationResult } from '../types/queryOpt';

interface AlgorithmAnalysisModuleProps {
  result: OptimizationResult;
}

export const AlgorithmAnalysisModule: React.FC<AlgorithmAnalysisModuleProps> = ({ result }) => {
  const { metrics, dpStates, optimalState } = result;

  // Top reused DP states to demonstrate overlapping subproblems
  const reusedStates = [...dpStates]
    .filter((s) => s.reuseCount > 0)
    .sort((a, b) => b.reuseCount - a.reuseCount)
    .slice(0, 6);

  // Complexity scaling rows for n = 2 .. 10
  const scalingRows = Array.from({ length: 9 }, (_, i) => {
    const n = i + 2;
    const dpSubsets = Math.pow(2, n) - 1;
    const dpTransitionsEst = n * Math.pow(2, n - 1);
    const exhaustiveLeftDeep = factorial(n);
    return { n, dpSubsets, dpTransitionsEst, exhaustiveLeftDeep };
  });

  const finalPred =
    optimalState && optimalState.predecessorMask !== null
      ? result.dpStateMap[optimalState.predecessorMask]
      : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-5 border-b border-slate-200">
        <h1 className="text-2xl font-bold text-slate-900">Algorithm & Complexity Analysis</h1>
        <p className="mt-1 text-sm text-slate-600">
          Theoretical foundations, recurrence formulation, documented cost model, and scaling
          comparison between Dynamic Programming and exhaustive enumeration.
        </p>
      </div>

      {/* Measured Run Telemetry */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">DP States Stored</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {metrics.dpStatesEvaluated}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Candidate Transitions</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {metrics.candidateTransitionsEvaluated}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Subproblem Reuses</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-sky-700">
            {metrics.totalSubproblemReuses}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Optimizer Runtime</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {metrics.optimizerTimeMs} ms
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Est. DP Table Memory</div>
          <div className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
            {(metrics.estimatedMemoryBytes / 1024).toFixed(1)} KB
          </div>
        </div>
      </div>

      {/* Recurrence + Optimal Substructure + Overlapping Subproblems */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            1. Recurrence Relation & Optimal Substructure
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            For any subset of relations <strong>S</strong>, the minimum cost left-deep join plan
            must end with joining a previously optimal subset <strong>S − {'{R}'}</strong> with a
            base table <strong>R ∈ S</strong> connected to it in the join graph:
          </p>

          <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 font-mono text-xs text-slate-900 space-y-1.5">
            <div>Best[S] = min over valid R ∈ S of:</div>
            <div className="pl-4 text-sky-800 font-semibold">
              Best[S − {'{R}'}] + JoinCost(Best[S − {'{R}'}], R)
            </div>
            <div className="pt-1 text-slate-600">Base Case: Best[{'{R}'}] = 0</div>
          </div>

          {optimalState && finalPred && (
            <div className="p-3.5 rounded-md bg-emerald-50/60 border border-emerald-200 text-xs text-slate-800 space-y-1">
              <div className="font-semibold text-emerald-900">
                Proof on Current Query ({optimalState.subsetLabel})
              </div>
              <p>
                The global optimal plan <span className="font-mono">{optimalState.planExpression}</span>{' '}
                (cost <span className="font-mono font-semibold">{optimalState.bestCost.toLocaleString()}</span>)
                reuses the optimal subplan for <span className="font-mono">{finalPred.subsetLabel}</span>{' '}
                (cost <span className="font-mono">{finalPred.bestCost.toLocaleString()}</span>).
                If a cheaper plan existed for <span className="font-mono">{finalPred.subsetLabel}</span>,
                substituting it would yield a strictly cheaper full plan—contradicting optimality.
              </p>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900">
            2. Overlapping Subproblems (Memoization Reuse)
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Instead of recomputing the join cost of a subset across every permutation branch, DP
            evaluates each subset <strong>S</strong> once and reuses its stored cost{' '}
            <span className="font-mono">Best[S]</span> across all larger supersets{' '}
            <span className="font-mono">S ∪ {'{R}'}</span>.
          </p>

          {reusedStates.length > 0 ? (
            <div className="border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 px-3 font-medium">Memoized Subset</th>
                    <th className="py-2 px-3 font-medium text-right">Best Cost</th>
                    <th className="py-2 px-3 font-medium text-right">Reused By Supersets</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {reusedStates.map((s) => (
                    <tr key={s.mask}>
                      <td className="py-2 px-3 text-slate-900">{s.subsetLabel}</td>
                      <td className="py-2 px-3 text-right text-slate-700">
                        {s.bestCost.toLocaleString()}
                      </td>
                      <td className="py-2 px-3 text-right font-semibold text-sky-700">
                        {s.reuseCount}×
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Run a valid query with 2+ tables to observe subproblem reuse counts.
            </p>
          )}
        </div>
      </div>

      {/* Cost Model Documentation + Complexity Scaling */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900">
            3. Documented Physical Cost Model
          </h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            QueryOpt distinguishes <strong>estimated logical/I/O cost units</strong> from actual
            database execution time. Cardinalities scale by join selectivity{' '}
            <span className="font-mono">f</span>, with block factor{' '}
            <span className="font-mono">P = {BLOCK_SIZE_TUPLES} rows/block</span>:
          </p>
          <div className="space-y-2.5 text-xs">
            <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
              <div className="font-semibold text-slate-900">Output Cardinality</div>
              <div className="font-mono text-slate-700 mt-0.5">
                |L ⋈ R| = max(1, round(|L| × |R| × ∏ f))
              </div>
            </div>
            <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
              <div className="font-semibold text-slate-900">Nested-Loop Join (Default)</div>
              <div className="font-mono text-slate-700 mt-0.5">
                Cost = B(L) + B(L) × B(R) + B(O)
              </div>
            </div>
            <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
              <div className="font-semibold text-slate-900">Grace Hash Join</div>
              <div className="font-mono text-slate-700 mt-0.5">
                Cost = 3 × (B(L) + B(R)) + B(O)
              </div>
            </div>
            <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
              <div className="font-semibold text-slate-900">Sort-Merge Join</div>
              <div className="font-mono text-slate-700 mt-0.5">
                Cost = B(L)log₂B(L) + B(R)log₂B(R) + B(L) + B(R) + B(O)
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900">
              4. Time & Space Complexity: DP vs. Exhaustive O(n!)
            </h2>
            <span className="text-xs font-mono text-slate-500">
              Time: O(n · 2ⁿ) · Space: O(2ⁿ)
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Dynamic Programming reduces left-deep join search from factorial permutation growth{' '}
            <span className="font-mono">O(n!)</span> to exponential subset enumeration{' '}
            <span className="font-mono">O(n · 2ⁿ)</span>, avoiding redundant subtree evaluations.
          </p>

          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 px-3 font-medium">Tables (n)</th>
                  <th className="py-2 px-3 font-medium text-right">DP States (2ⁿ − 1)</th>
                  <th className="py-2 px-3 font-medium text-right">DP Transitions (≤ n·2ⁿ⁻¹)</th>
                  <th className="py-2 px-3 font-medium text-right">Exhaustive Orders (n!)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {scalingRows.map((r) => {
                  const isCurrentN = r.n === metrics.tableCount;
                  return (
                    <tr key={r.n} className={isCurrentN ? 'bg-sky-50 font-semibold' : ''}>
                      <td className="py-1.5 px-3 text-slate-900">
                        {r.n} {isCurrentN ? '(Current)' : ''}
                      </td>
                      <td className="py-1.5 px-3 text-right text-slate-700">
                        {r.dpSubsets.toLocaleString()}
                      </td>
                      <td className="py-1.5 px-3 text-right text-sky-700">
                        {r.dpTransitionsEst.toLocaleString()}
                      </td>
                      <td className="py-1.5 px-3 text-right text-orange-700">
                        {r.exhaustiveLeftDeep.toLocaleString()}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
