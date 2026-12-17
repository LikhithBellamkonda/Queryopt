export type JoinAlgorithm = 'nested_loop' | 'hash' | 'sort_merge';

export interface TableDef {
  id: string;
  name: string;
  shortCode: string;
  rows: number;
  avgRowBytes: number;
  primaryKey: string;
  columns: string[];
  description: string;
}

export interface JoinEdge {
  id: string;
  leftTableId: string;
  rightTableId: string;
  leftColumn: string;
  rightColumn: string;
  selectivity: number; // (0, 1]
}

export interface SampleQueryPreset {
  id: string;
  title: string;
  category: string;
  testCaseLabel: string;
  description: string;
  sql: string;
  tableIds: string[];
  edges: JoinEdge[];
  defaultAlgorithm?: JoinAlgorithm;
}

export interface JoinTreeNode {
  id: string;
  type: 'base' | 'join';
  label: string;
  shortLabel: string;
  tableId?: string;
  estimatedRows: number;
  joinCost: number;
  cumulativeCost: number;
  selectivity?: number;
  left?: JoinTreeNode;
  right?: JoinTreeNode;
}

export interface CandidateTransition {
  subsetMask: number;
  subsetLabel: string;
  predecessorMask: number;
  predecessorLabel: string;
  addedTableId: string;
  addedTableName: string;
  addedTableShort: string;
  predecessorCost: number;
  predecessorRows: number;
  addedTableRows: number;
  combinedSelectivity: number;
  outputRows: number;
  joinStepCost: number;
  totalCost: number;
  isNewBest: boolean;
  isSelectedBest: boolean;
  formulaSummary: string;
}

export interface DPStateEntry {
  mask: number;
  size: number;
  tableIds: string[];
  subsetLabel: string;
  shortLabel: string;
  bestCost: number;
  estimatedRows: number;
  predecessorMask: number | null;
  addedTableId: string | null;
  planExpression: string;
  candidates: CandidateTransition[];
  reuseCount: number;
  tree: JoinTreeNode;
}

export type TraceStepPhase =
  | 'init'
  | 'subset_start'
  | 'evaluate_candidate'
  | 'subset_complete'
  | 'reconstruct_plan';

export interface TraceStep {
  stepIndex: number;
  phase: TraceStepPhase;
  phaseLabel: string;
  activeMask: number;
  subsetSize: number;
  activeSubsetLabel: string;
  activeCandidate?: CandidateTransition;
  currentBestCost: number | null;
  completedMasks: number[];
  title: string;
  explanation: string;
  partialTree?: JoinTreeNode;
}

export interface AlternativePlan {
  id: string;
  orderTableIds: string[];
  orderShortLabel: string;
  expression: string;
  totalCost: number;
  peakIntermediateRows: number;
  finalOutputRows: number;
  isOptimal: boolean;
  isBaselineSqlOrder: boolean;
  isWorstValid: boolean;
  tree: JoinTreeNode;
  stepCosts: {
    step: number;
    label: string;
    leftRows: number;
    rightRows: number;
    outputRows: number;
    stepCost: number;
    cumulativeCost: number;
  }[];
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  connectedComponents: string[][];
}

export interface OptimizationMetrics {
  tableCount: number;
  edgeCount: number;
  dpStatesEvaluated: number;
  candidateTransitionsEvaluated: number;
  totalSubproblemReuses: number;
  validExhaustivePlans: number;
  optimizerTimeMs: number;
  estimatedMemoryBytes: number;
  optimalCost: number;
  sqlOrderCost: number;
  worstValidCost: number;
  savingsVsSqlPercent: number;
  savingsVsWorstPercent: number;
}

export interface OptimizationResult {
  isValid: boolean;
  validation: ValidationResult;
  algorithm: JoinAlgorithm;
  tables: TableDef[];
  edges: JoinEdge[];
  dpStates: DPStateEntry[];
  dpStateMap: Record<number, DPStateEntry>;
  traceSteps: TraceStep[];
  optimalState: DPStateEntry | null;
  alternativePlans: AlternativePlan[];
  metrics: OptimizationMetrics;
}
