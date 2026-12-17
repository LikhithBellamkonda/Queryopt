import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { OptimizationResult } from '../types/queryOpt';

interface CostComparisonModuleProps {
  result: OptimizationResult;
  onGoToConfig: () => void;
}

export const CostComparisonModule: React.FC<CostComparisonModuleProps> = ({
  result,
  onGoToConfig,
}) => {
  if (!result.isValid || !result.optimalState || result.alternativePlans.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center max-w-xl mx-auto mt-8">
        <AlertTriangle className="w-8 h-8 text-red-600 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-slate-900">Cost Comparison Unavailable</h2>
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

  const { metrics, alternativePlans } = result;
  const optimalPlan = alternativePlans.find((p) => p.isOptimal) ?? alternativePlans[0];
  const sqlBaseline =
    alternativePlans.find((p) => p.isBaselineSqlOrder) ?? alternativePlans[0];
  const worstPlan = alternativePlans[alternativePlans.length - 1];

  // Select up to 8 representative plans evenly spaced from best to worst for crisp bar chart
  const sampledPlans =
    alternativePlans.length <= 8
      ? alternativePlans
      : [
          alternativePlans[0],
          ...Array.from({ length: 6 }, (_, i) => {
            const idx = Math.round(((i + 1) * (alternativePlans.length - 1)) / 7);
            return alternativePlans[idx];
          }),
          alternativePlans[alternativePlans.length - 1],
        ].filter((p, idx, arr) => arr.findIndex((x) => x.id === p.id) === idx);

  const maxCost = Math.max(1, ...sampledPlans.map((p) => p.totalCost));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-5 border-b border-slate-200">
        <h1 className="text-2xl font-bold text-slate-900">Cost Comparison Dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">
          Quantitative comparison of estimated execution costs, intermediate cardinalities, and
          baseline savings across valid candidate join plans.
        </p>
      </div>

      {/* 4-Column Metric Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Optimal DP Plan Cost</div>
          <div className="mt-1.5 text-2xl font-bold text-emerald-700 font-mono tabular-nums">
            {metrics.optimalCost.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono truncate">
            {optimalPlan.expression}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">SQL Declaration Order Cost</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {metrics.sqlOrderCost.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-sky-700 font-mono tabular-nums">
            {metrics.savingsVsSqlPercent > 0
              ? `${metrics.savingsVsSqlPercent}% saved by DP`
              : 'Matches optimal order'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Worst Valid Plan Cost</div>
          <div className="mt-1.5 text-2xl font-bold text-orange-700 font-mono tabular-nums">
            {metrics.worstValidCost.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {metrics.savingsVsWorstPercent}% reduction achieved
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Candidate Plans Evaluated</div>
          <div className="mt-1.5 text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {metrics.validExhaustivePlans.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Peak optimal rows: {optimalPlan.peakIntermediateRows.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Horizontal Cost Comparison Chart + Intermediate Cardinality Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Estimated Plan Cost Spectrum
            </h2>
            <span className="text-xs text-slate-500">Lower cost = more efficient</span>
          </div>

          <div className="space-y-3">
            {sampledPlans.map((plan) => {
              const pct = Math.max(3, Math.round((plan.totalCost / maxCost) * 100));
              const barColor = plan.isOptimal
                ? 'bg-emerald-600'
                : plan.isBaselineSqlOrder
                ? 'bg-sky-600'
                : plan.isWorstValid
                ? 'bg-orange-600'
                : 'bg-slate-400';

              const roleLabel = plan.isOptimal
                ? 'Optimal (DP)'
                : plan.isBaselineSqlOrder
                ? 'SQL Baseline'
                : plan.isWorstValid
                ? 'Worst Valid'
                : 'Alternative';

              return (
                <div key={plan.id} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-mono font-medium text-slate-900 truncate">
                        {plan.expression}
                      </span>
                      <span className="text-[11px] text-slate-500 shrink-0">· {roleLabel}</span>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 shrink-0">
                      {plan.totalCost.toLocaleString()}
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded overflow-hidden">
                    <div
                      className={`h-full rounded ${barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Intermediate Cardinality Comparison */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-1">
            Intermediate Result Cardinalities
          </h2>
          <p className="text-xs text-slate-500 mb-4">
            Comparing join output row counts across execution steps (Optimal vs. SQL vs. Worst).
          </p>

          <div className="space-y-4">
            {[
              { title: 'Optimal Plan (DP)', plan: optimalPlan, tone: 'text-emerald-700' },
              { title: 'SQL Baseline Order', plan: sqlBaseline, tone: 'text-sky-700' },
              { title: 'Worst Valid Plan', plan: worstPlan, tone: 'text-orange-700' },
            ].map(({ title, plan, tone }) => (
              <div key={title} className="border-t border-slate-100 pt-3 first:border-t-0 first:pt-0">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className={`font-semibold ${tone}`}>{title}</span>
                  <span className="font-mono tabular-nums text-slate-500">
                    Peak: {plan.peakIntermediateRows.toLocaleString()} rows
                  </span>
                </div>
                <div className="space-y-1">
                  {plan.stepCosts.map((sc) => (
                    <div
                      key={sc.step}
                      className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-700"
                    >
                      <span className="truncate pr-2">
                        Step {sc.step}: {sc.label}
                      </span>
                      <span className="shrink-0">
                        {sc.outputRows.toLocaleString()} rows (+{sc.stepCost.toLocaleString()})
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Full Plan Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900">
            Complete Candidate Plan Comparison Table
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {alternativePlans.length} valid join orders
          </span>
        </div>

        <div className="overflow-x-auto max-h-80 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2.5 px-4 font-medium">Rank</th>
                <th className="py-2.5 px-4 font-medium">Join Expression</th>
                <th className="py-2.5 px-4 font-medium text-right">Peak Rows</th>
                <th className="py-2.5 px-4 font-medium text-right">Estimated Cost</th>
                <th className="py-2.5 px-4 font-medium text-right">Delta vs. Optimal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {alternativePlans.map((p, idx) => {
                const deltaPct =
                  metrics.optimalCost > 0
                    ? (((p.totalCost - metrics.optimalCost) / metrics.optimalCost) * 100).toFixed(1)
                    : '0.0';
                return (
                  <tr key={p.id} className={p.isOptimal ? 'bg-emerald-50/50' : 'hover:bg-slate-50'}>
                    <td className="py-2 px-4 font-mono tabular-nums text-slate-500">#{idx + 1}</td>
                    <td className="py-2 px-4 font-mono text-slate-900 font-medium">
                      {p.expression}
                    </td>
                    <td className="py-2 px-4 font-mono tabular-nums text-right text-slate-700">
                      {p.peakIntermediateRows.toLocaleString()}
                    </td>
                    <td className="py-2 px-4 font-mono tabular-nums text-right font-semibold text-slate-900">
                      {p.totalCost.toLocaleString()}
                    </td>
                    <td
                      className={`py-2 px-4 font-mono tabular-nums text-right ${
                        p.isOptimal ? 'text-emerald-700 font-semibold' : 'text-slate-600'
                      }`}
                    >
                      {p.isOptimal ? '0.0% (Optimal)' : `+${deltaPct}%`}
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
