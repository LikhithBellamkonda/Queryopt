import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { AlternativePlan, OptimizationResult } from '../types/queryOpt';
import { JoinTreeSvg } from './JoinTreeSvg';

interface JoinTreesModuleProps {
  result: OptimizationResult;
  onGoToConfig: () => void;
}

export const JoinTreesModule: React.FC<JoinTreesModuleProps> = ({ result, onGoToConfig }) => {
  const plans = result.alternativePlans;
  const optimalPlan = plans.find((p) => p.isOptimal) ?? plans[0] ?? null;
  const defaultAlt =
    plans.find((p) => !p.isOptimal && p.isBaselineSqlOrder) ??
    plans.find((p) => !p.isOptimal) ??
    plans[0] ??
    null;

  const [selectedAltId, setSelectedAltId] = useState<string>(defaultAlt?.id ?? '');

  React.useEffect(() => {
    const nextDefault =
      plans.find((p) => !p.isOptimal && p.isBaselineSqlOrder) ??
      plans.find((p) => !p.isOptimal) ??
      plans[0];
    setSelectedAltId(nextDefault?.id ?? '');
  }, [result, plans]);

  if (!result.isValid || !result.optimalState || plans.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center max-w-xl mx-auto mt-8">
        <AlertTriangle className="w-8 h-8 text-red-600 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-slate-900">Join Trees Unavailable</h2>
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

  const selectedAlt: AlternativePlan =
    plans.find((p) => p.id === selectedAltId) ?? defaultAlt ?? plans[0];

  const costRatio =
    optimalPlan && optimalPlan.totalCost > 0
      ? (selectedAlt.totalCost / optimalPlan.totalCost).toFixed(2)
      : '1.00';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Join Tree Visualization</h1>
          <p className="mt-1 text-sm text-slate-600">
            Inspect the reconstructed optimal left-deep execution tree alongside alternative valid
            join orders.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="alt-plan-select" className="text-xs font-medium text-slate-600">
            Compare Against:
          </label>
          <select
            id="alt-plan-select"
            value={selectedAlt.id}
            onChange={(e) => setSelectedAltId(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white text-slate-900 max-w-xs"
          >
            {plans.map((p, idx) => {
              const tags: string[] = [];
              if (p.isOptimal) tags.push('Optimal');
              if (p.isBaselineSqlOrder) tags.push('SQL Order');
              if (p.isWorstValid && !p.isOptimal) tags.push('Worst');
              const suffix = tags.length > 0 ? ` [${tags.join(', ')}]` : '';
              return (
                <option key={p.id} value={p.id}>
                  #{idx + 1}: {p.orderShortLabel} — {p.totalCost.toLocaleString()}
                  {suffix}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* Side-by-Side Trees */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        {/* Optimal Tree */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <span className="text-xs font-semibold text-emerald-700">
                Selected Optimal Plan (DP)
              </span>
              <h2 className="text-base font-bold text-slate-900 font-mono mt-0.5">
                {result.optimalState.planExpression}
              </h2>
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="text-xs text-slate-500">Estimated Cost</div>
              <div className="text-base font-bold text-emerald-700">
                {result.optimalState.bestCost.toLocaleString()}
              </div>
            </div>
          </div>

          <JoinTreeSvg tree={result.optimalState.tree} variant="optimal" />

          {optimalPlan && optimalPlan.stepCosts.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-800 mb-2">
                Step-by-Step Join Execution Breakdown
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 pr-2 font-medium">Join Step</th>
                      <th className="py-1.5 px-2 font-medium text-right">Out Rows</th>
                      <th className="py-1.5 pl-2 font-medium text-right">Step Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {optimalPlan.stepCosts.map((sc) => (
                      <tr key={sc.step}>
                        <td className="py-1.5 pr-2 text-slate-900">{sc.label}</td>
                        <td className="py-1.5 px-2 text-right text-slate-600">
                          {sc.outputRows.toLocaleString()}
                        </td>
                        <td className="py-1.5 pl-2 text-right font-semibold text-emerald-700">
                          +{sc.stepCost.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Alternative Tree */}
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <span className="text-xs font-semibold text-orange-700">
                Alternative Plan ({costRatio}× optimal cost)
              </span>
              <h2 className="text-base font-bold text-slate-900 font-mono mt-0.5">
                {selectedAlt.expression}
              </h2>
            </div>
            <div className="text-right font-mono tabular-nums">
              <div className="text-xs text-slate-500">Estimated Cost</div>
              <div className="text-base font-bold text-orange-700">
                {selectedAlt.totalCost.toLocaleString()}
              </div>
            </div>
          </div>

          <JoinTreeSvg
            tree={selectedAlt.tree}
            variant={selectedAlt.isOptimal ? 'optimal' : 'alternative'}
          />

          {selectedAlt.stepCosts.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <h3 className="text-xs font-semibold text-slate-800 mb-2">
                Step-by-Step Join Execution Breakdown
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-1.5 pr-2 font-medium">Join Step</th>
                      <th className="py-1.5 px-2 font-medium text-right">Out Rows</th>
                      <th className="py-1.5 pl-2 font-medium text-right">Step Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {selectedAlt.stepCosts.map((sc) => (
                      <tr key={sc.step}>
                        <td className="py-1.5 pr-2 text-slate-900">{sc.label}</td>
                        <td className="py-1.5 px-2 text-right text-slate-600">
                          {sc.outputRows.toLocaleString()}
                        </td>
                        <td className="py-1.5 pl-2 text-right font-semibold text-orange-700">
                          +{sc.stepCost.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Candidate Plans Directory */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-slate-900">
            All Valid Connected Left-Deep Join Plans ({plans.length})
          </h2>
          <span className="text-xs text-slate-500">Click any row to inspect its execution tree</span>
        </div>

        <div className="overflow-x-auto max-h-72 overflow-y-auto border border-slate-200 rounded-md">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2 px-3 font-medium">Rank</th>
                <th className="py-2 px-3 font-medium">Join Order</th>
                <th className="py-2 px-3 font-medium">Classification</th>
                <th className="py-2 px-3 font-medium text-right">Peak Intermediate Rows</th>
                <th className="py-2 px-3 font-medium text-right">Total Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {plans.map((p, idx) => {
                const isSelected = p.id === selectedAlt.id;
                const tags: string[] = [];
                if (p.isOptimal) tags.push('Optimal (DP)');
                if (p.isBaselineSqlOrder) tags.push('SQL Order');
                if (p.isWorstValid && !p.isOptimal) tags.push('Worst Valid');

                return (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedAltId(p.id)}
                    className={`cursor-pointer ${
                      isSelected ? 'bg-orange-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2 px-3 font-mono tabular-nums text-slate-500">#{idx + 1}</td>
                    <td className="py-2 px-3 font-mono text-slate-900 font-medium">
                      {p.expression}
                    </td>
                    <td className="py-2 px-3 text-slate-600">
                      {tags.length > 0 ? tags.join(' · ') : 'Alternative'}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums text-right text-slate-700">
                      {p.peakIntermediateRows.toLocaleString()}
                    </td>
                    <td
                      className={`py-2 px-3 font-mono tabular-nums text-right font-semibold ${
                        p.isOptimal ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {p.totalCost.toLocaleString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
