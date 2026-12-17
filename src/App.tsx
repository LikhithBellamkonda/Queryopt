import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Sliders,
  Play,
  Table2,
  GitBranch,
  BarChart3,
  BookOpen,
  Menu,
  X,
  Database,
} from 'lucide-react';
import { SAMPLE_QUERIES, TABLE_CATALOG } from './data/schemas';
import { runJoinOrderOptimization } from './engine/dpOptimizer';
import { JoinAlgorithm, JoinEdge, SampleQueryPreset, TableDef } from './types/queryOpt';
import { ModuleId, OverviewDashboard } from './components/OverviewDashboard';
import { QueryConfigModule } from './components/QueryConfigModule';
import { DPExecutionStudio } from './components/DPExecutionStudio';
import { DPTableModule } from './components/DPTableModule';
import { JoinTreesModule } from './components/JoinTreesModule';
import { CostComparisonModule } from './components/CostComparisonModule';
import { AlgorithmAnalysisModule } from './components/AlgorithmAnalysisModule';

const NAV_ITEMS: { id: ModuleId; label: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'query_config', label: 'Query Config', icon: <Sliders className="w-4 h-4" /> },
  { id: 'dp_studio', label: 'DP Studio', icon: <Play className="w-4 h-4" /> },
  { id: 'dp_table', label: 'DP Table', icon: <Table2 className="w-4 h-4" /> },
  { id: 'join_trees', label: 'Join Trees', icon: <GitBranch className="w-4 h-4" /> },
  { id: 'cost_comparison', label: 'Cost Comparison', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'algorithm_analysis', label: 'Algorithm Analysis', icon: <BookOpen className="w-4 h-4" /> },
];

export default function App() {
  const initialPreset = SAMPLE_QUERIES[0];

  const [activeModule, setActiveModule] = useState<ModuleId>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [activePresetId, setActivePresetId] = useState<string>(initialPreset.id);
  const [presetTitle, setPresetTitle] = useState<string>(initialPreset.title);
  const [sql, setSql] = useState<string>(initialPreset.sql);
  const [tables, setTables] = useState<TableDef[]>(() =>
    initialPreset.tableIds
      .map((id) => TABLE_CATALOG.find((t) => t.id === id)!)
      .filter(Boolean)
      .map((t) => ({ ...t }))
  );
  const [edges, setEdges] = useState<JoinEdge[]>(() =>
    initialPreset.edges.map((e) => ({ ...e }))
  );
  const [algorithm, setAlgorithm] = useState<JoinAlgorithm>(
    initialPreset.defaultAlgorithm ?? 'nested_loop'
  );
  const [traceStepIndex, setTraceStepIndex] = useState<number>(0);

  const optimizationResult = useMemo(
    () => runJoinOrderOptimization(tables, edges, algorithm),
    [tables, edges, algorithm]
  );

  const handleSelectPreset = (preset: SampleQueryPreset) => {
    setActivePresetId(preset.id);
    setPresetTitle(preset.title);
    setSql(preset.sql);
    setTables(
      preset.tableIds
        .map((id) => TABLE_CATALOG.find((t) => t.id === id)!)
        .filter(Boolean)
        .map((t) => ({ ...t }))
    );
    setEdges(preset.edges.map((e) => ({ ...e })));
    if (preset.defaultAlgorithm) setAlgorithm(preset.defaultAlgorithm);
    setTraceStepIndex(0);
  };

  const handleUpdateConfig = (next: {
    sql?: string;
    tables?: TableDef[];
    edges?: JoinEdge[];
    algorithm?: JoinAlgorithm;
  }) => {
    if (next.sql !== undefined) setSql(next.sql);
    if (next.tables !== undefined) setTables(next.tables);
    if (next.edges !== undefined) setEdges(next.edges);
    if (next.algorithm !== undefined) setAlgorithm(next.algorithm);
    if (next.sql !== undefined || next.tables !== undefined || next.edges !== undefined) {
      setPresetTitle('Custom Query Configuration');
    }
    setTraceStepIndex(0);
  };

  const navigateTo = (moduleId: ModuleId) => {
    setActiveModule(moduleId);
    setMobileMenuOpen(false);
  };

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeModule)?.label ?? 'Overview';

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar (248px) */}
      <aside className="hidden md:flex md:w-[248px] md:flex-col md:fixed md:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-14 px-5 flex items-center gap-2.5 border-b border-slate-200">
          <Database className="w-5 h-5 text-sky-600 shrink-0" />
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            QueryOpt
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary modules">
          {NAV_ITEMS.map((item) => {
            const active = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateTo(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-sky-50 text-sky-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="font-medium text-slate-700 truncate">{presetTitle}</div>
          <div className="font-mono tabular-nums">
            {tables.length} tables · {edges.length} joins
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 flex flex-col z-50">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Database className="w-5 h-5 text-sky-600" />
                <span className="text-base font-bold text-slate-900">QueryOpt</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateTo(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg cursor-pointer ${
                      active
                        ? 'bg-sky-50 text-sky-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 md:pl-[248px] flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden p-1.5 rounded-md text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                QueryOpt Simulator
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <select
              aria-label="Quick switch sample query"
              value={activePresetId}
              onChange={(e) => {
                const found = SAMPLE_QUERIES.find((q) => q.id === e.target.value);
                if (found) handleSelectPreset(found);
              }}
              className="hidden sm:block px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-slate-50 text-slate-800 max-w-[230px]"
            >
              {SAMPLE_QUERIES.map((q) => (
                <option key={q.id} value={q.id}>
                  {q.testCaseLabel} — {q.title}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => {
                setTraceStepIndex(0);
                navigateTo('dp_studio');
              }}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Run DP Trace
            </button>
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1320px] w-full mx-auto">
          {activeModule === 'dashboard' && (
            <OverviewDashboard
              result={optimizationResult}
              sql={sql}
              presetTitle={presetTitle}
              onNavigate={navigateTo}
            />
          )}

          {activeModule === 'query_config' && (
            <QueryConfigModule
              activePresetId={activePresetId}
              sql={sql}
              tables={tables}
              edges={edges}
              algorithm={algorithm}
              validation={optimizationResult.validation}
              onSelectPreset={handleSelectPreset}
              onUpdateConfig={handleUpdateConfig}
              onRunAndInspectStudio={() => {
                setTraceStepIndex(0);
                navigateTo('dp_studio');
              }}
            />
          )}

          {activeModule === 'dp_studio' && (
            <DPExecutionStudio
              result={optimizationResult}
              stepIndex={traceStepIndex}
              onChangeStep={setTraceStepIndex}
              onGoToConfig={() => navigateTo('query_config')}
            />
          )}

          {activeModule === 'dp_table' && (
            <DPTableModule
              result={optimizationResult}
              currentTraceStepIndex={traceStepIndex}
              onGoToConfig={() => navigateTo('query_config')}
            />
          )}

          {activeModule === 'join_trees' && (
            <JoinTreesModule
              result={optimizationResult}
              onGoToConfig={() => navigateTo('query_config')}
            />
          )}

          {activeModule === 'cost_comparison' && (
            <CostComparisonModule
              result={optimizationResult}
              onGoToConfig={() => navigateTo('query_config')}
            />
          )}

          {activeModule === 'algorithm_analysis' && (
            <AlgorithmAnalysisModule result={optimizationResult} />
          )}
        </main>
      </div>
    </div>
  );
}
