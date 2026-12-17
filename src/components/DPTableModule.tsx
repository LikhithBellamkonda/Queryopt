import React, { useState } from 'react';
import { Search, AlertTriangle } from 'lucide-react';
import { DPStateEntry, OptimizationResult } from '../types/queryOpt';

interface DPTableModuleProps {
  result: OptimizationResult;
  currentTraceStepIndex: number;
  onGoToConfig: () => void;
}

export const DPTableModule: React.FC<DPTableModuleProps> = ({
  result,
  currentTraceStepIndex,
  onGoToConfig,
}) => {
  const [sizeFilter, setSizeFilter] = useState<number | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [syncWithTrace, setSyncWithTrace] = useState(false);
  const [selectedMask, setSelectedMask] = useState<number | null>(
    result.optimalState?.mask ?? null
  );

  React.useEffect(() => {
    setSelectedMask(result.optimalState?.mask ?? result.dpStates[0]?.mask ?? null);
  }, [result]);

  if (!result.isValid) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center max-w-xl mx-auto mt-8">
        <AlertTriangle className="w-8 h-8 text-red-600 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-slate-900">DP Table Unavailable</h2>
        <p className="mt-2 text-sm text-slate-600">
          {result.validation.errors[0] ?? 'Configure a valid connected query first.'}
        </p>
        <button
          type="button"
          onClick={onGoToConfig}
          className="mt-5 px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
        >
          Go to Query Configuration
        </button>
      </div>
    );
  }

  const traceStep = result.traceSteps[currentTraceStepIndex];
  const traceCompletedMasks = new Set(traceStep?.completedMasks ?? []);

  const visibleStates = result.dpStates.filter((s) => {
    if (syncWithTrace && !traceCompletedMasks.has(s.mask)) return false;
    if (sizeFilter !== 'all' && s.size !== sizeFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        s.subsetLabel.toLowerCase().includes(q) ||
        s.shortLabel.toLowerCase().includes(q) ||
        s.planExpression.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const inspectedState: DPStateEntry | null =
    result.dpStateMap[selectedMask ?? -1] ?? visibleStates[0] ?? null;

  const sizes = Array.from(new Set(result.dpStates.map((s) => s.size))).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dynamic Programming Table</h1>
          <p className="mt-1 text-sm text-slate-600">
            All subset costs and backtracking decisions computed by the DP optimizer. Select any
            row to inspect candidate transitions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSyncWithTrace(false)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                !syncWithTrace ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Complete Table ({result.dpStates.length})
            </button>
            <button
              type="button"
              onClick={() => setSyncWithTrace(true)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                syncWithTrace ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Studio Step {currentTraceStepIndex + 1} ({traceCompletedMasks.size})
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setSizeFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
              sizeFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            All Sizes
          </button>
          {sizes.map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setSizeFilter(sz)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer whitespace-nowrap ${
                sizeFilter === sz ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              |S| = {sz}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter subset or plan..."
            aria-label="Filter DP table subsets"
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-sky-500"
          />
        </div>
      </div>

      {/* Table + Transition Inspector Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2.5 px-3.5 font-semibold">Subset (S)</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Candidate Costs</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Best Cost</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Est. Rows</th>
                  <th className="py-2.5 px-3.5 font-semibold">Selected Plan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleStates.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No DP states match the current filter.
                    </td>
                  </tr>
                ) : (
                  visibleStates.map((s) => {
                    const isSelected = inspectedState?.mask === s.mask;
                    const candidateCostList =
                      s.candidates.length > 0
                        ? s.candidates.map((c) => c.totalCost.toLocaleString()).join(' / ')
                        : '0 (Base)';
                    return (
                      <tr
                        key={s.mask}
                        onClick={() => setSelectedMask(s.mask)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-sky-50/80' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-3.5">
                          <div className="font-mono font-semibold text-slate-900">
                            {s.shortLabel}
                          </div>
                          <div className="text-[11px] text-slate-500">{s.subsetLabel}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 max-w-[170px] truncate">
                          {candidateCostList}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                          {s.bestCost.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                          {s.estimatedRows.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3.5 font-mono text-slate-900 whitespace-nowrap">
                          {s.planExpression}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Candidate Transition Inspector */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          {inspectedState ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <div className="text-xs text-slate-500">
                    DP State Inspector · Size |S| = {inspectedState.size}
                  </div>
                  <h2 className="text-base font-bold text-slate-900 mt-0.5">
                    Subset {inspectedState.subsetLabel}
                  </h2>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-xs text-slate-500">Best[S]</div>
                  <div className="text-base font-bold text-emerald-700">
                    {inspectedState.bestCost.toLocaleString()}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs bg-slate-50 border border-slate-200 rounded-md p-3">
                <div>
                  <div className="text-slate-500">Optimal Subplan</div>
                  <div className="font-mono font-semibold text-slate-900 mt-0.5">
                    {inspectedState.planExpression}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Est. Cardinality</div>
                  <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                    {inspectedState.estimatedRows.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500">Subproblem Reuses</div>
                  <div className="font-mono font-semibold text-sky-700 tabular-nums mt-0.5">
                    {inspectedState.reuseCount}×
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-900 mb-2">
                  Evaluated Candidate Transitions ({inspectedState.candidates.length})
                </h3>
                {inspectedState.candidates.length === 0 ? (
                  <p className="text-xs text-slate-600 p-3 rounded-md bg-slate-50 border border-slate-200">
                    Base relation initialization: Best[{inspectedState.subsetLabel}] = 0.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {inspectedState.candidates.map((cand, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-md border text-xs ${
                          cand.isSelectedBest
                            ? 'bg-emerald-50/70 border-emerald-300'
                            : 'bg-white border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-slate-900">
                            {cand.predecessorLabel} ⋈ {cand.addedTableName}
                          </span>
                          <span
                            className={`font-medium ${
                              cand.isSelectedBest ? 'text-emerald-700' : 'text-slate-500'
                            }`}
                          >
                            {cand.isSelectedBest ? 'Optimal Choice' : 'Alternative'}
                          </span>
                        </div>

                        <div className="mt-1.5 grid grid-cols-3 gap-2 font-mono tabular-nums text-[11px] text-slate-700">
                          <span>Pred: {cand.predecessorCost.toLocaleString()}</span>
                          <span>+Join: {cand.joinStepCost.toLocaleString()}</span>
                          <span className="font-semibold text-right text-slate-900">
                            = {cand.totalCost.toLocaleString()}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500 font-mono">
                          Output: {cand.outputRows.toLocaleString()} rows (f ={' '}
                          {cand.combinedSelectivity})
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500 py-8 text-center">
              Select a subset row on the left to inspect candidate transitions.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
