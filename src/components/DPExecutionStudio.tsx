import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  RotateCcw,
  SkipForward,
  AlertTriangle,
} from 'lucide-react';
import { DPStateEntry, OptimizationResult } from '../types/queryOpt';
import { JoinTreeSvg } from './JoinTreeSvg';

interface DPExecutionStudioProps {
  result: OptimizationResult;
  stepIndex: number;
  onChangeStep: (nextIndex: number) => void;
  onGoToConfig: () => void;
}

export const DPExecutionStudio: React.FC<DPExecutionStudioProps> = ({
  result,
  stepIndex,
  onChangeStep,
  onGoToConfig,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState<number>(850);

  const steps = result.traceSteps;
  const safeStepIdx = Math.min(Math.max(0, stepIndex), Math.max(0, steps.length - 1));
  const currentStep = steps[safeStepIdx];

  useEffect(() => {
    if (!isPlaying) return;
    if (safeStepIdx >= steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      onChangeStep(safeStepIdx + 1);
    }, speedMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, safeStepIdx, steps.length, speedMs, onChangeStep]);

  // Stop autoplay if query changes and becomes invalid
  useEffect(() => {
    if (!result.isValid) setIsPlaying(false);
  }, [result.isValid]);

  if (!result.isValid || steps.length === 0 || !currentStep) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center max-w-xl mx-auto mt-8">
        <AlertTriangle className="w-8 h-8 text-red-600 mx-auto mb-3" />
        <h2 className="text-lg font-semibold text-slate-900">
          Cannot Launch DP Execution Studio
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          {result.validation.errors[0] ?? 'Please configure a valid connected join query first.'}
        </p>
        <button
          type="button"
          onClick={onGoToConfig}
          className="mt-5 px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer"
        >
          Fix Query Configuration
        </button>
      </div>
    );
  }

  const completedSet = new Set(currentStep.completedMasks);

  // Group all DP states by subset size k = 1 .. n
  const maxK = result.tables.length;
  const statesBySize: Record<number, DPStateEntry[]> = {};
  for (let k = 1; k <= maxK; k++) statesBySize[k] = [];
  for (const s of result.dpStates) {
    statesBySize[s.size]?.push(s);
  }

  const completedStatesAtStep = result.dpStates.filter((s) => completedSet.has(s.mask));

  // Quick phase jump indices
  const phaseFirstIndex = (size: number, phase?: string) => {
    const idx = steps.findIndex((st) =>
      phase ? st.phase === phase : st.subsetSize === size && st.phase !== 'init'
    );
    return idx >= 0 ? idx : 0;
  };

  return (
    <div className="space-y-6">
      {/* Header & Transport Controls */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-slate-500">
              {currentStep.phaseLabel} · Step {safeStepIdx + 1} of {steps.length}
            </div>
            <h1 className="text-xl font-bold text-slate-900 mt-0.5">
              Dynamic Programming Execution Studio
            </h1>
          </div>

          {/* Interactive Playback Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                onChangeStep(0);
              }}
              disabled={safeStepIdx === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-45 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                onChangeStep(Math.max(0, safeStepIdx - 1));
              }}
              disabled={safeStepIdx === 0}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-45 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Previous Step
            </button>

            <button
              type="button"
              onClick={() => {
                if (safeStepIdx >= steps.length - 1) {
                  onChangeStep(0);
                  setIsPlaying(true);
                } else {
                  setIsPlaying((p) => !p);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  Auto Play
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                onChangeStep(Math.min(steps.length - 1, safeStepIdx + 1));
              }}
              disabled={safeStepIdx >= steps.length - 1}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 disabled:opacity-45 rounded-lg cursor-pointer whitespace-nowrap"
            >
              Next Step
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                onChangeStep(steps.length - 1);
              }}
              disabled={safeStepIdx >= steps.length - 1}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-45 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Jump to Final Result
            </button>
          </div>
        </div>

        {/* Scrubber & Speed Row */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="flex-1 flex items-center gap-3">
            <label htmlFor="trace-scrubber" className="text-xs font-medium text-slate-600 shrink-0">
              Trace Progress
            </label>
            <input
              id="trace-scrubber"
              type="range"
              min={0}
              max={steps.length - 1}
              value={safeStepIdx}
              onChange={(e) => {
                setIsPlaying(false);
                onChangeStep(Number(e.target.value));
              }}
              className="w-full accent-sky-600 cursor-pointer"
            />
            <span className="text-xs font-mono tabular-nums text-slate-600 shrink-0">
              {safeStepIdx + 1}/{steps.length}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-slate-500">Speed:</span>
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-50 p-0.5">
              {[
                { label: '0.5x', ms: 1400 },
                { label: '1x', ms: 850 },
                { label: '2x', ms: 350 },
              ].map((sp) => (
                <button
                  key={sp.label}
                  type="button"
                  onClick={() => setSpeedMs(sp.ms)}
                  className={`px-2 py-1 text-xs font-mono rounded cursor-pointer ${
                    speedMs === sp.ms
                      ? 'bg-white text-slate-900 shadow-xs font-medium'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Stage Jump Pills (Interactive Filter/Stage Bar) */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              onChangeStep(0);
            }}
            className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
              currentStep.phase === 'init'
                ? 'bg-sky-50 border-sky-300 text-sky-800 font-medium'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            1. Initialization
          </button>
          {Array.from({ length: maxK - 1 }, (_, i) => i + 2).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                onChangeStep(phaseFirstIndex(k));
              }}
              className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                currentStep.subsetSize === k && currentStep.phase !== 'reconstruct_plan'
                  ? 'bg-sky-50 border-sky-300 text-sky-800 font-medium'
                  : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              {k}. {k}-Table Subsets
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              onChangeStep(steps.length - 1);
            }}
            className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
              currentStep.phase === 'reconstruct_plan'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-medium'
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
          >
            Final Reconstruction
          </button>
        </div>
      </div>

      {/* Two-Zone Sandbox Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left/Main Stage (7 cols): Subset Lattice + Candidate Evaluation + Tree */}
        <div className="xl:col-span-7 space-y-6">
          {/* Active Step & Explanation Banner */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-sky-700">{currentStep.phaseLabel}</span>
              <span className="text-xs font-mono text-slate-500">
                Active Subset: {currentStep.activeSubsetLabel}
              </span>
            </div>
            <h2 className="mt-1 text-lg font-semibold text-slate-900">{currentStep.title}</h2>
            <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
              {currentStep.explanation}
            </p>

            {/* Candidate Arithmetic Box when evaluating a transition */}
            {currentStep.activeCandidate && (
              <div className="mt-4 p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900">
                    Candidate Transition Evaluation
                  </span>
                  <span
                    className={`font-semibold ${
                      currentStep.activeCandidate.isNewBest
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                    }`}
                  >
                    {currentStep.activeCandidate.isNewBest
                      ? 'Selected as New Minimum'
                      : 'Discarded (Higher Cost)'}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                  <div>
                    <div className="text-slate-500">Predecessor Best</div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      {currentStep.activeCandidate.predecessorCost.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      {currentStep.activeCandidate.predecessorRows.toLocaleString()} rows
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">
                      Added Table ({currentStep.activeCandidate.addedTableShort})
                    </div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      {currentStep.activeCandidate.addedTableRows.toLocaleString()} rows
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      f = {currentStep.activeCandidate.combinedSelectivity}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Join Step Cost</div>
                    <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                      +{currentStep.activeCandidate.joinStepCost.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      → {currentStep.activeCandidate.outputRows.toLocaleString()} rows
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Total Candidate Cost</div>
                    <div
                      className={`font-mono font-bold tabular-nums mt-0.5 ${
                        currentStep.activeCandidate.isNewBest
                          ? 'text-emerald-700'
                          : 'text-slate-900'
                      }`}
                    >
                      {currentStep.activeCandidate.totalCost.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono">
                      Best so far: {currentStep.currentBestCost?.toLocaleString() ?? '—'}
                    </div>
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-200 text-[11px] font-mono text-slate-600 break-all">
                  {currentStep.activeCandidate.formulaSummary}
                </div>
              </div>
            )}
          </div>

          {/* Subset Lattice State Progression */}
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">
              DP Subset Lattice Progression
            </h3>
            <div className="space-y-3">
              {Array.from({ length: maxK }, (_, i) => i + 1).map((k) => {
                const entries = statesBySize[k] ?? [];
                if (entries.length === 0) return null;
                return (
                  <div key={k} className="space-y-1.5">
                    <div className="text-xs font-medium text-slate-500">
                      Size |S| = {k} {k === 1 ? '(Base Relations)' : '(Joined Subsets)'}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {entries.map((entry) => {
                        const isActive = currentStep.activeMask === entry.mask;
                        const isCompleted = completedSet.has(entry.mask);
                        const isPred =
                          currentStep.activeCandidate?.predecessorMask === entry.mask;

                        let boxStyle = 'bg-slate-50 border-slate-200 text-slate-500';
                        let statusText = 'Pending';

                        if (isActive) {
                          boxStyle = 'bg-sky-50 border-sky-500 text-slate-900 ring-1 ring-sky-500';
                          statusText =
                            currentStep.phase === 'reconstruct_plan' ? 'Optimal Plan' : 'Evaluating';
                        } else if (isPred) {
                          boxStyle = 'bg-amber-50 border-amber-400 text-slate-900';
                          statusText = 'Reused Input';
                        } else if (isCompleted) {
                          boxStyle = 'bg-emerald-50/60 border-emerald-300 text-slate-900';
                          statusText = 'Memoized';
                        }

                        return (
                          <div
                            key={entry.mask}
                            className={`px-3 py-2 rounded-md border text-xs transition-colors ${boxStyle}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-semibold truncate">
                                {entry.shortLabel}
                              </span>
                              <span className="text-[11px] font-medium shrink-0">
                                {statusText}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center justify-between font-mono tabular-nums text-[11px]">
                              <span>
                                Cost:{' '}
                                {isCompleted ||
                                (isActive && currentStep.currentBestCost !== null)
                                  ? (isActive && currentStep.currentBestCost !== null
                                      ? currentStep.currentBestCost
                                      : entry.bestCost
                                    ).toLocaleString()
                                  : '—'}
                              </span>
                              <span>
                                {isCompleted
                                  ? `${entry.estimatedRows.toLocaleString()} r`
                                  : ''}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Deck (5 cols): Live Tree + Memoized DP Table Snapshot */}
        <div className="xl:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h3 className="text-sm font-semibold text-slate-900 mb-2">
              {currentStep.phase === 'reconstruct_plan'
                ? 'Reconstructed Optimal Join Tree'
                : 'Active Join Tree Construction'}
            </h3>
            {currentStep.partialTree ? (
              <JoinTreeSvg
                tree={currentStep.partialTree}
                variant={
                  currentStep.phase === 'reconstruct_plan' ? 'optimal' : 'trace'
                }
              />
            ) : (
              <div className="h-52 flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-xs text-slate-500 p-4 text-center">
                Base relations initialized. Advance to Step 2 to inspect candidate join trees.
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Memoized DP Table Snapshot
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {completedStatesAtStep.length}/{result.dpStates.length} states
              </span>
            </div>

            <div className="overflow-x-auto max-h-72 overflow-y-auto border border-slate-200 rounded-md">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2 px-3 font-medium">Subset</th>
                    <th className="py-2 px-3 font-medium text-right">Best Cost</th>
                    <th className="py-2 px-3 font-medium text-right">Est. Rows</th>
                    <th className="py-2 px-3 font-medium">Selected Plan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {completedStatesAtStep.map((s) => {
                    const isActive = s.mask === currentStep.activeMask;
                    return (
                      <tr
                        key={s.mask}
                        className={isActive ? 'bg-sky-50 font-medium' : 'hover:bg-slate-50'}
                      >
                        <td className="py-2 px-3 font-mono text-slate-900 whitespace-nowrap">
                          {s.shortLabel}
                        </td>
                        <td className="py-2 px-3 font-mono tabular-nums text-right text-slate-900">
                          {s.bestCost.toLocaleString()}
                        </td>
                        <td className="py-2 px-3 font-mono tabular-nums text-right text-slate-600">
                          {s.estimatedRows.toLocaleString()}
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-800 whitespace-nowrap">
                          {s.planExpression}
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
    </div>
  );
};
