import { BLOCK_SIZE_TUPLES } from '../data/schemas';
import {
  AlternativePlan,
  CandidateTransition,
  DPStateEntry,
  JoinAlgorithm,
  JoinEdge,
  JoinTreeNode,
  OptimizationResult,
  TableDef,
  TraceStep,
  ValidationResult,
} from '../types/queryOpt';

/**
 * Computes pages/blocks for a given tuple count using documented block size.
 */
export function rowsToBlocks(rows: number): number {
  return Math.max(1, Math.ceil(rows / BLOCK_SIZE_TUPLES));
}

/**
 * Documented cost estimation model for joining left relation L with right base relation R.
 * Separates estimated cost units from actual wall-clock execution time.
 */
export function computeJoinStepCost(
  leftRows: number,
  rightRows: number,
  outputRows: number,
  algorithm: JoinAlgorithm
): { cost: number; formulaText: string } {
  const leftBlocks = rowsToBlocks(leftRows);
  const rightBlocks = rowsToBlocks(rightRows);
  const outBlocks = rowsToBlocks(outputRows);

  if (algorithm === 'nested_loop') {
    // Block Nested-Loop Join: scan outer blocks + for each outer block scan inner blocks + emit output blocks
    const cost = leftBlocks + leftBlocks * rightBlocks + outBlocks;
    return {
      cost,
      formulaText: `blocks(L) + blocks(L) × blocks(R) + blocks(O) = ${leftBlocks.toLocaleString()} + (${leftBlocks.toLocaleString()} × ${rightBlocks.toLocaleString()}) + ${outBlocks.toLocaleString()} = ${cost.toLocaleString()}`,
    };
  }

  if (algorithm === 'hash') {
    // Grace Hash Join: 3 * (blocks(L) + blocks(R)) + blocks(O)
    const cost = 3 * (leftBlocks + rightBlocks) + outBlocks;
    return {
      cost,
      formulaText: `3 × (blocks(L) + blocks(R)) + blocks(O) = 3 × (${leftBlocks.toLocaleString()} + ${rightBlocks.toLocaleString()}) + ${outBlocks.toLocaleString()} = ${cost.toLocaleString()}`,
    };
  }

  // Sort-Merge Join: sort cost ~ B*log2(B) + merge scan + output
  const sortLeft = Math.round(leftBlocks * Math.max(1, Math.log2(leftBlocks + 1)));
  const sortRight = Math.round(rightBlocks * Math.max(1, Math.log2(rightBlocks + 1)));
  const cost = sortLeft + sortRight + leftBlocks + rightBlocks + outBlocks;
  return {
    cost,
    formulaText: `sort(L) + sort(R) + merge + blocks(O) = ${sortLeft.toLocaleString()} + ${sortRight.toLocaleString()} + ${(leftBlocks + rightBlocks).toLocaleString()} + ${outBlocks.toLocaleString()} = ${cost.toLocaleString()}`,
  };
}

/**
 * Validates selected tables and join edges (requires >= 2 tables, valid edge endpoints,
 * positive selectivities, and a single connected join graph).
 */
export function validateJoinQuery(tables: TableDef[], edges: JoinEdge[]): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (tables.length < 2) {
    errors.push('At least 2 tables are required for join-order optimization.');
  }
  if (tables.length > 7) {
    errors.push('QueryOpt supports up to 7 tables in interactive exhaustive comparison mode.');
  }

  const tableSet = new Set(tables.map((t) => t.id));
  const adj = new Map<string, Set<string>>();
  for (const t of tables) {
    adj.set(t.id, new Set());
  }

  for (const edge of edges) {
    if (!tableSet.has(edge.leftTableId) || !tableSet.has(edge.rightTableId)) {
      warnings.push(`Edge ${edge.id} references a table outside the current selection and is ignored.`);
      continue;
    }
    if (edge.leftTableId === edge.rightTableId) {
      errors.push(`Self-join edge on ${edge.leftTableId} is invalid in base join graph.`);
      continue;
    }
    if (edge.selectivity <= 0 || edge.selectivity > 1) {
      errors.push(`Selectivity on edge ${edge.leftTableId} ⋈ ${edge.rightTableId} must be in (0, 1].`);
    }
    adj.get(edge.leftTableId)?.add(edge.rightTableId);
    adj.get(edge.rightTableId)?.add(edge.leftTableId);
  }

  // BFS for connected components
  const visited = new Set<string>();
  const connectedComponents: string[][] = [];
  for (const t of tables) {
    if (visited.has(t.id)) continue;
    const comp: string[] = [];
    const queue = [t.id];
    visited.add(t.id);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      comp.push(curr);
      for (const nxt of adj.get(curr) ?? []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
    connectedComponents.push(comp);
  }

  if (tables.length >= 2 && connectedComponents.length > 1) {
    const compNames = connectedComponents
      .map((comp) => `{${comp.map((id) => tables.find((t) => t.id === id)?.name ?? id).join(', ')}}`)
      .join(' and ');
    errors.push(
      `Disconnected join graph detected across components ${compNames}. Add a join condition connecting them to avoid Cartesian products.`
    );
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    connectedComponents,
  };
}

function getConnectingSelectivity(
  subsetMask: number,
  addedIdx: number,
  tables: TableDef[],
  edges: JoinEdge[]
): { connected: boolean; combinedSelectivity: number } {
  const addedId = tables[addedIdx].id;
  let connected = false;
  let combinedSelectivity = 1;

  for (let i = 0; i < tables.length; i++) {
    if ((subsetMask & (1 << i)) === 0) continue;
    const otherId = tables[i].id;
    for (const edge of edges) {
      if (
        (edge.leftTableId === addedId && edge.rightTableId === otherId) ||
        (edge.rightTableId === addedId && edge.leftTableId === otherId)
      ) {
        connected = true;
        combinedSelectivity *= edge.selectivity;
      }
    }
  }

  return { connected, combinedSelectivity };
}

function countBits(n: number): number {
  let c = 0;
  let x = n;
  while (x > 0) {
    c += x & 1;
    x >>= 1;
  }
  return c;
}

function buildPlanExpression(
  mask: number,
  stateMap: Record<number, DPStateEntry>,
  tables: TableDef[]
): string {
  const state = stateMap[mask];
  if (!state) return '';
  if (state.size === 1) return state.shortLabel;
  if (state.predecessorMask == null || state.addedTableId == null) return state.shortLabel;

  const addedTable = tables.find((t) => t.id === state.addedTableId)!;
  const predExpr = stateMap[state.predecessorMask]?.planExpression ?? '';
  const wrappedPred = state.size > 2 ? `(${predExpr})` : predExpr;
  return `${wrappedPred} ⋈ ${addedTable.shortCode}`;
}

/**
 * Executes Left-Deep Join Ordering Dynamic Programming with complete step-by-step tracing,
 * backtracking reconstruction, and exhaustive alternative plan evaluation.
 */
export function runJoinOrderOptimization(
  tables: TableDef[],
  edges: JoinEdge[],
  algorithm: JoinAlgorithm
): OptimizationResult {
  const tStart = performance.now();
  const validation = validateJoinQuery(tables, edges);

  const emptyMetrics = {
    tableCount: tables.length,
    edgeCount: edges.length,
    dpStatesEvaluated: 0,
    candidateTransitionsEvaluated: 0,
    totalSubproblemReuses: 0,
    validExhaustivePlans: 0,
    optimizerTimeMs: 0,
    estimatedMemoryBytes: 0,
    optimalCost: 0,
    sqlOrderCost: 0,
    worstValidCost: 0,
    savingsVsSqlPercent: 0,
    savingsVsWorstPercent: 0,
  };

  if (!validation.isValid) {
    return {
      isValid: false,
      validation,
      algorithm,
      tables,
      edges,
      dpStates: [],
      dpStateMap: {},
      traceSteps: [],
      optimalState: null,
      alternativePlans: [],
      metrics: emptyMetrics,
    };
  }

  const n = tables.length;
  const fullMask = (1 << n) - 1;
  const dpStateMap: Record<number, DPStateEntry> = {};
  const dpStates: DPStateEntry[] = [];
  const traceSteps: TraceStep[] = [];
  const completedMasks: number[] = [];

  let candidateTransitionsEvaluated = 0;

  // Step 1: Initialization for single-table base relations (|S| = 1)
  for (let i = 0; i < n; i++) {
    const mask = 1 << i;
    const t = tables[i];
    const baseTree: JoinTreeNode = {
      id: `node_base_${t.id}`,
      type: 'base',
      label: t.name,
      shortLabel: t.shortCode,
      tableId: t.id,
      estimatedRows: t.rows,
      joinCost: 0,
      cumulativeCost: 0,
    };
    const entry: DPStateEntry = {
      mask,
      size: 1,
      tableIds: [t.id],
      subsetLabel: `{${t.name}}`,
      shortLabel: t.shortCode,
      bestCost: 0,
      estimatedRows: t.rows,
      predecessorMask: null,
      addedTableId: null,
      planExpression: t.shortCode,
      candidates: [],
      reuseCount: 0,
      tree: baseTree,
    };
    dpStateMap[mask] = entry;
    dpStates.push(entry);
    completedMasks.push(mask);
  }

  traceSteps.push({
    stepIndex: 0,
    phase: 'init',
    phaseLabel: 'Step 1 · Initialization',
    activeMask: 0,
    subsetSize: 1,
    activeSubsetLabel: tables.map((t) => `{${t.shortCode}}`).join(', '),
    currentBestCost: 0,
    completedMasks: [...completedMasks],
    title: 'Initialize Base Relation DP States',
    explanation: `Set Best[{R}] = 0 for all ${n} base relations (${tables
      .map((t) => `${t.shortCode}: ${t.rows.toLocaleString()} rows`)
      .join(', ')}). Single tables incur zero join cost prior to joining.`,
  });

  // Group masks by subset size k = 2 .. n
  const masksBySize: number[][] = Array.from({ length: n + 1 }, () => []);
  for (let mask = 1; mask <= fullMask; mask++) {
    masksBySize[countBits(mask)].push(mask);
  }

  // Step 2..N: Evaluate subsets of size k = 2 .. n
  for (let k = 2; k <= n; k++) {
    for (const mask of masksBySize[k]) {
      const subsetTableIndices: number[] = [];
      for (let i = 0; i < n; i++) {
        if ((mask & (1 << i)) !== 0) subsetTableIndices.push(i);
      }

      const subsetTableIds = subsetTableIndices.map((i) => tables[i].id);
      const subsetLabel = `{${subsetTableIndices.map((i) => tables[i].name).join(', ')}}`;
      const shortLabel = subsetTableIndices.map((i) => tables[i].shortCode).join(', ');

      // Collect valid left-deep transitions: S = (S \ {R}) ⋈ R where (S \ {R}) is already solved & connected to R
      const validAdditions: {
        predMask: number;
        addedIdx: number;
        combinedSelectivity: number;
      }[] = [];

      for (const addedIdx of subsetTableIndices) {
        const predMask = mask ^ (1 << addedIdx);
        const predEntry = dpStateMap[predMask];
        if (!predEntry) continue; // Disconnected predecessor had no valid plan

        const { connected, combinedSelectivity } = getConnectingSelectivity(
          predMask,
          addedIdx,
          tables,
          edges
        );
        if (!connected) continue;

        validAdditions.push({ predMask, addedIdx, combinedSelectivity });
      }

      // Skip disconnected subsets that cannot be formed via valid joins
      if (validAdditions.length === 0) continue;

      const phaseLabel =
        k === 2
          ? 'Step 2 · Two-Table Subsets'
          : k === 3
          ? 'Step 3 · Three-Table Subsets'
          : `Step ${k} · ${k}-Table Subsets`;

      traceSteps.push({
        stepIndex: traceSteps.length,
        phase: 'subset_start',
        phaseLabel,
        activeMask: mask,
        subsetSize: k,
        activeSubsetLabel: subsetLabel,
        currentBestCost: null,
        completedMasks: [...completedMasks],
        title: `Evaluate Subset ${subsetLabel}`,
        explanation: `Considering ${validAdditions.length} valid left-deep transition${
          validAdditions.length > 1 ? 's' : ''
        } for subset ${subsetLabel} by extending previously solved (${k - 1})-table DP states.`,
      });

      let bestCost = Infinity;
      let bestPredMask: number | null = null;
      let bestAddedIdx: number | null = null;
      let bestOutputRows = 0;
      let bestJoinCost = 0;
      let bestSelectivity = 1;

      const candidates: CandidateTransition[] = [];

      for (const { predMask, addedIdx, combinedSelectivity } of validAdditions) {
        const predEntry = dpStateMap[predMask];
        const addedTable = tables[addedIdx];
        predEntry.reuseCount += 1;
        candidateTransitionsEvaluated += 1;

        const outputRows = Math.max(
          1,
          Math.round(predEntry.estimatedRows * addedTable.rows * combinedSelectivity)
        );

        const { cost: joinStepCost, formulaText } = computeJoinStepCost(
          predEntry.estimatedRows,
          addedTable.rows,
          outputRows,
          algorithm
        );

        const totalCost = predEntry.bestCost + joinStepCost;
        const isNewBest = totalCost < bestCost;

        if (isNewBest) {
          bestCost = totalCost;
          bestPredMask = predMask;
          bestAddedIdx = addedIdx;
          bestOutputRows = outputRows;
          bestJoinCost = joinStepCost;
          bestSelectivity = combinedSelectivity;
        }

        const predExpr = predEntry.size > 1 ? `(${predEntry.planExpression})` : predEntry.planExpression;

        const candidate: CandidateTransition = {
          subsetMask: mask,
          subsetLabel,
          predecessorMask: predMask,
          predecessorLabel: predEntry.subsetLabel,
          addedTableId: addedTable.id,
          addedTableName: addedTable.name,
          addedTableShort: addedTable.shortCode,
          predecessorCost: predEntry.bestCost,
          predecessorRows: predEntry.estimatedRows,
          addedTableRows: addedTable.rows,
          combinedSelectivity,
          outputRows,
          joinStepCost,
          totalCost,
          isNewBest,
          isSelectedBest: false,
          formulaSummary: `${predExpr} ⋈ ${addedTable.shortCode} · ${formulaText}`,
        };

        candidates.push(candidate);

        const partialTree: JoinTreeNode = {
          id: `trace_${mask}_${addedTable.id}`,
          type: 'join',
          label: `${predEntry.shortLabel} ⋈ ${addedTable.shortCode}`,
          shortLabel: `⋈`,
          estimatedRows: outputRows,
          joinCost: joinStepCost,
          cumulativeCost: totalCost,
          selectivity: combinedSelectivity,
          left: predEntry.tree,
          right: {
            id: `trace_right_${mask}_${addedTable.id}`,
            type: 'base',
            label: addedTable.name,
            shortLabel: addedTable.shortCode,
            tableId: addedTable.id,
            estimatedRows: addedTable.rows,
            joinCost: 0,
            cumulativeCost: 0,
          },
        };

        traceSteps.push({
          stepIndex: traceSteps.length,
          phase: 'evaluate_candidate',
          phaseLabel,
          activeMask: mask,
          subsetSize: k,
          activeSubsetLabel: subsetLabel,
          activeCandidate: candidate,
          currentBestCost: bestCost,
          completedMasks: [...completedMasks],
          title: `Candidate: ${predExpr} ⋈ ${addedTable.shortCode}`,
          explanation: `Reuse Best[${predEntry.subsetLabel}] = ${predEntry.bestCost.toLocaleString()} (${predEntry.estimatedRows.toLocaleString()} rows) + JoinCost(${addedTable.shortCode}: ${addedTable.rows.toLocaleString()} rows, f=${combinedSelectivity}) = ${joinStepCost.toLocaleString()} → Total ${totalCost.toLocaleString()}${
            isNewBest ? ' (New Minimum!)' : ' (Exceeds current best)'
          }.`,
          partialTree,
        });
      }

      if (bestPredMask !== null && bestAddedIdx !== null) {
        for (const c of candidates) {
          c.isSelectedBest =
            c.predecessorMask === bestPredMask && c.addedTableId === tables[bestAddedIdx].id;
        }

        const bestPredEntry = dpStateMap[bestPredMask];
        const bestAddedTable = tables[bestAddedIdx];

        const bestTree: JoinTreeNode = {
          id: `node_join_${mask}`,
          type: 'join',
          label: `${shortLabel}`,
          shortLabel: `⋈`,
          estimatedRows: bestOutputRows,
          joinCost: bestJoinCost,
          cumulativeCost: bestCost,
          selectivity: bestSelectivity,
          left: bestPredEntry.tree,
          right: {
            id: `node_right_${mask}_${bestAddedTable.id}`,
            type: 'base',
            label: bestAddedTable.name,
            shortLabel: bestAddedTable.shortCode,
            tableId: bestAddedTable.id,
            estimatedRows: bestAddedTable.rows,
            joinCost: 0,
            cumulativeCost: 0,
          },
        };

        const entry: DPStateEntry = {
          mask,
          size: k,
          tableIds: subsetTableIds,
          subsetLabel,
          shortLabel,
          bestCost,
          estimatedRows: bestOutputRows,
          predecessorMask: bestPredMask,
          addedTableId: bestAddedTable.id,
          planExpression: '',
          candidates,
          reuseCount: 0,
          tree: bestTree,
        };
        dpStateMap[mask] = entry;
        entry.planExpression = buildPlanExpression(mask, dpStateMap, tables);
        dpStates.push(entry);
        completedMasks.push(mask);

        traceSteps.push({
          stepIndex: traceSteps.length,
          phase: 'subset_complete',
          phaseLabel,
          activeMask: mask,
          subsetSize: k,
          activeSubsetLabel: subsetLabel,
          currentBestCost: bestCost,
          completedMasks: [...completedMasks],
          title: `Memoize Best[${subsetLabel}] = ${bestCost.toLocaleString()}`,
          explanation: `Stored optimal subplan ${entry.planExpression} with Best Cost ${bestCost.toLocaleString()} and estimated cardinality ${bestOutputRows.toLocaleString()} rows.`,
          partialTree: bestTree,
        });
      }
    }
  }

  const optimalState = dpStateMap[fullMask] ?? null;

  if (optimalState) {
    traceSteps.push({
      stepIndex: traceSteps.length,
      phase: 'reconstruct_plan',
      phaseLabel: 'Final · Plan Reconstruction',
      activeMask: fullMask,
      subsetSize: n,
      activeSubsetLabel: optimalState.subsetLabel,
      currentBestCost: optimalState.bestCost,
      completedMasks: [...completedMasks],
      title: `Reconstruct Optimal Join Tree: ${optimalState.planExpression}`,
      explanation: `Backtracked stored DP decisions from ${optimalState.subsetLabel} down to base relations. Minimum estimated cost is ${optimalState.bestCost.toLocaleString()} units with final output cardinality ${optimalState.estimatedRows.toLocaleString()} rows.`,
      partialTree: optimalState.tree,
    });
  }

  // Enumerate all valid connected left-deep plans (up to n <= 7) for comparison
  const alternativePlans = enumerateAllValidLeftDeepPlans(
    tables,
    edges,
    algorithm,
    optimalState?.planExpression ?? ''
  );

  const tEnd = performance.now();
  const optimizerTimeMs = Math.max(0.05, Number((tEnd - tStart).toFixed(2)));

  const sqlOrderPlan =
    alternativePlans.find((p) => p.isBaselineSqlOrder) ?? alternativePlans[0] ?? null;
  const worstPlan =
    alternativePlans.length > 0 ? alternativePlans[alternativePlans.length - 1] : null;

  const optimalCost = optimalState?.bestCost ?? 0;
  const sqlOrderCost = sqlOrderPlan?.totalCost ?? optimalCost;
  const worstValidCost = worstPlan?.totalCost ?? optimalCost;

  const savingsVsSqlPercent =
    sqlOrderCost > 0 ? Number((((sqlOrderCost - optimalCost) / sqlOrderCost) * 100).toFixed(1)) : 0;
  const savingsVsWorstPercent =
    worstValidCost > 0
      ? Number((((worstValidCost - optimalCost) / worstValidCost) * 100).toFixed(1))
      : 0;

  const totalSubproblemReuses = dpStates.reduce((acc, s) => acc + s.reuseCount, 0);

  return {
    isValid: true,
    validation,
    algorithm,
    tables,
    edges,
    dpStates,
    dpStateMap,
    traceSteps,
    optimalState,
    alternativePlans,
    metrics: {
      tableCount: n,
      edgeCount: edges.length,
      dpStatesEvaluated: dpStates.length,
      candidateTransitionsEvaluated,
      totalSubproblemReuses,
      validExhaustivePlans: alternativePlans.length,
      optimizerTimeMs,
      estimatedMemoryBytes: dpStates.length * 320 + candidateTransitionsEvaluated * 160,
      optimalCost,
      sqlOrderCost,
      worstValidCost,
      savingsVsSqlPercent,
      savingsVsWorstPercent,
    },
  };
}

/**
 * Enumerates all valid connected left-deep join orders so users can inspect alternative trees
 * and verify that DP found the true global minimum in the left-deep search space.
 */
function enumerateAllValidLeftDeepPlans(
  tables: TableDef[],
  edges: JoinEdge[],
  algorithm: JoinAlgorithm,
  optimalExpr: string
): AlternativePlan[] {
  const n = tables.length;
  if (n < 2 || n > 7) return [];

  const results: AlternativePlan[] = [];
  const sqlDeclarationOrder = tables.map((t) => t.id).join('::');

  const dfs = (
    currentMask: number,
    orderIndices: number[],
    currentRows: number,
    cumulativeCost: number,
    peakRows: number,
    currentTree: JoinTreeNode,
    currentExpr: string,
    stepCosts: AlternativePlan['stepCosts']
  ) => {
    if (orderIndices.length === n) {
      const orderTableIds = orderIndices.map((i) => tables[i].id);
      const isBaselineSqlOrder = orderTableIds.join('::') === sqlDeclarationOrder;
      results.push({
        id: `plan_${orderTableIds.join('_')}`,
        orderTableIds,
        orderShortLabel: orderIndices.map((i) => tables[i].shortCode).join(' → '),
        expression: currentExpr,
        totalCost: cumulativeCost,
        peakIntermediateRows: peakRows,
        finalOutputRows: currentRows,
        isOptimal: currentExpr === optimalExpr,
        isBaselineSqlOrder,
        isWorstValid: false,
        tree: currentTree,
        stepCosts,
      });
      return;
    }

    for (let nextIdx = 0; nextIdx < n; nextIdx++) {
      if ((currentMask & (1 << nextIdx)) !== 0) continue;
      const { connected, combinedSelectivity } = getConnectingSelectivity(
        currentMask,
        nextIdx,
        tables,
        edges
      );
      if (!connected) continue;

      const nextTable = tables[nextIdx];
      const outRows = Math.max(1, Math.round(currentRows * nextTable.rows * combinedSelectivity));
      const { cost: stepCost } = computeJoinStepCost(
        currentRows,
        nextTable.rows,
        outRows,
        algorithm
      );
      const newCumulative = cumulativeCost + stepCost;
      const wrappedExpr = orderIndices.length > 1 ? `(${currentExpr})` : currentExpr;
      const nextExpr = `${wrappedExpr} ⋈ ${nextTable.shortCode}`;

      const nextTree: JoinTreeNode = {
        id: `alt_${currentMask}_${nextIdx}`,
        type: 'join',
        label: nextExpr,
        shortLabel: '⋈',
        estimatedRows: outRows,
        joinCost: stepCost,
        cumulativeCost: newCumulative,
        selectivity: combinedSelectivity,
        left: currentTree,
        right: {
          id: `alt_base_${currentMask}_${nextIdx}`,
          type: 'base',
          label: nextTable.name,
          shortLabel: nextTable.shortCode,
          tableId: nextTable.id,
          estimatedRows: nextTable.rows,
          joinCost: 0,
          cumulativeCost: 0,
        },
      };

      dfs(
        currentMask | (1 << nextIdx),
        [...orderIndices, nextIdx],
        outRows,
        newCumulative,
        Math.max(peakRows, outRows),
        nextTree,
        nextExpr,
        [
          ...stepCosts,
          {
            step: orderIndices.length,
            label: nextExpr,
            leftRows: currentRows,
            rightRows: nextTable.rows,
            outputRows: outRows,
            stepCost,
            cumulativeCost: newCumulative,
          },
        ]
      );
    }
  };

  for (let startIdx = 0; startIdx < n; startIdx++) {
    const startTable = tables[startIdx];
    const baseTree: JoinTreeNode = {
      id: `alt_start_${startIdx}`,
      type: 'base',
      label: startTable.name,
      shortLabel: startTable.shortCode,
      tableId: startTable.id,
      estimatedRows: startTable.rows,
      joinCost: 0,
      cumulativeCost: 0,
    };
    dfs(
      1 << startIdx,
      [startIdx],
      startTable.rows,
      0,
      startTable.rows,
      baseTree,
      startTable.shortCode,
      []
    );
  }

  results.sort((a, b) => a.totalCost - b.totalCost);

  if (results.length > 0) {
    // Ensure exact optimal flag matches minimum cost if ties exist
    const minCost = results[0].totalCost;
    results.forEach((r, idx) => {
      if (r.expression === optimalExpr || (idx === 0 && r.totalCost === minCost)) {
        r.isOptimal = r.expression === optimalExpr || results.every((x) => x.expression !== optimalExpr);
      }
    });
    results[results.length - 1].isWorstValid = true;
  }

  return results;
}

export function factorial(n: number): number {
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}
