import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { BookOpen, ChartColumn, Layers, ShieldCheck, SlidersHorizontal, Gauge, X } from 'lucide-react';
import { evaluateArchitecture } from '../engine/evaluate';
import { getScenario } from '../data/scenarios';
import { referenceLakehouse } from '../data/samples/reference-lakehouse';
import { formatUSD, plural } from '../engine/requirements';
import { navigate, useLocation } from '../router';
import { useArchitectureStore } from '../store/architecture-store';
import { ArchitectureCanvas } from '../components/architecture-canvas/ArchitectureCanvas';
import { ComponentLibrary } from '../components/component-library/ComponentLibrary';
import { Inspector } from '../components/properties-panel/Inspector';
import { ValidationPanel } from '../components/validation-panel/ValidationPanel';
import { BudgetDashboard } from '../components/budget-dashboard/BudgetDashboard';
import { Scorecard } from '../components/scorecard/Scorecard';
import { BriefPanel } from '../components/studio/BriefPanel';
import { StudioToolbar } from '../components/studio/StudioToolbar';
import { useSessionFlag } from '../utils/use-session-flag';

type Tab = 'brief' | 'inspect' | 'validate' | 'cost' | 'score';
type MobileSheet = Tab | 'library' | null;

function useMediaQuery(q: string) {
  return useSyncExternalStore(
    (cb) => { const m = matchMedia(q); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => matchMedia(q).matches,
    () => true,
  );
}

/** Applies ?scenario= / ?mode=free / ?sample= once, then cleans the URL. */
function useUrlIntent() {
  const { search } = useLocation();
  useEffect(() => {
    const store = useArchitectureStore.getState();
    const scenarioId = search.get('scenario');
    const sample = search.get('sample');
    let handled = false;
    if (sample === 'reference') { store.loadArchitecture(referenceLakehouse()); handled = true; }
    else if (scenarioId && getScenario(scenarioId) && store.arch.scenarioId !== scenarioId) { store.newArchitecture('guided', scenarioId); handled = true; }
    else if (search.get('mode') === 'free' && store.arch.scenarioId) { store.newArchitecture('free'); handled = true; }
    if (handled || search.toString()) navigate('/studio', true);
  }, [search]);
}

export default function StudioPage() {
  useUrlIntent();
  const arch = useArchitectureStore((s) => s.arch);
  const selectedNodeId = useArchitectureStore((s) => s.selectedNodeId);
  const selectedEdgeId = useArchitectureStore((s) => s.selectedEdgeId);
  const evaluation = useMemo(() => evaluateArchitecture(arch), [arch]);
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [tab, setTab] = useState<Tab>('brief');
  const [sheet, setSheet] = useState<MobileSheet>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [panelCollapsed, setPanelCollapsed] = useSessionFlag('as.studio.panelCollapsed', false);

  useEffect(() => {
    if (selectedNodeId || selectedEdgeId) { setTab('inspect'); if (!desktop) setSheet('inspect'); }
  }, [selectedNodeId, selectedEdgeId, desktop]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select')) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); const s = useArchitectureStore.getState(); if (e.shiftKey) s.redo(); else s.undo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 3500); return () => clearTimeout(t); }, [toast]);

  const { counts } = evaluation.validation;
  const tabs: { id: Tab; label: string; icon: typeof BookOpen; badge?: string }[] = [
    { id: 'brief', label: 'Brief', icon: BookOpen },
    { id: 'inspect', label: 'Inspect', icon: SlidersHorizontal },
    { id: 'validate', label: 'Validation', icon: ShieldCheck, badge: counts.error ? String(counts.error) : undefined },
    { id: 'cost', label: 'Cost', icon: ChartColumn },
    { id: 'score', label: 'Score', icon: Gauge },
  ];
  const panel = (t: Tab) => ({
    brief: <BriefPanel evaluation={evaluation} />,
    inspect: <Inspector evaluation={evaluation} />,
    validate: <ValidationPanel evaluation={evaluation} />,
    cost: <BudgetDashboard evaluation={evaluation} />,
    score: <Scorecard evaluation={evaluation} />,
  })[t];
  const open = (t: Tab) => {
    if (!desktop) return setSheet(t);
    setTab(t);
    setPanelCollapsed(false);
  };

  const statusBar = (
    <div className="pointer-events-auto flex items-center gap-0.5 sm:gap-1.5 rounded-lg border border-line bg-panel/95 p-1 font-sans tabular-nums text-[10.5px] whitespace-nowrap sm:text-[11.5px] shadow-lg backdrop-blur" aria-label="Design status">
      <button onClick={() => open('validate')} className="rounded px-1.5 py-1 hover:bg-raised sm:px-2"><span className="text-err">{plural(counts.error, 'error')}</span> · <span className="text-warn">{plural(counts.warning, 'warning')}</span></button>
      <button onClick={() => open('cost')} className="rounded px-1.5 py-1 hover:bg-raised sm:px-2" data-testid="status-cost">{formatUSD(evaluation.cost.total)}/mo{evaluation.cost.utilization !== null ? ` · ${Math.round(evaluation.cost.utilization * 100)}%` : ''}</button>
      <button onClick={() => open('score')} className="rounded px-1.5 py-1 hover:bg-raised sm:px-2" data-testid="status-score">score {evaluation.score.overall}</button>
    </div>
  );

  return (
    <main id="main" className="flex h-[calc(100dvh-3.5rem)] flex-col">
      <StudioToolbar evaluation={evaluation} onValidate={() => open('validate')} flash={setToast}
        panel={desktop ? { collapsed: panelCollapsed, toggle: () => setPanelCollapsed(!panelCollapsed) } : undefined} />
      <div className="relative flex min-h-0 flex-1">
        {desktop && <aside className="w-64 shrink-0 border-r border-line bg-panel"><ComponentLibrary /></aside>}
        <section className="relative min-w-0 flex-1" aria-label="Canvas">
          <ArchitectureCanvas evaluation={evaluation} />
          <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2">{statusBar}</div>
        </section>
        {desktop && (
          // Collapsing only animates the width: the panel stays mounted, so the active tab and
          // each tab's own state survive. React Flow's ResizeObserver picks up the new canvas size.
          <aside id="studio-side-panel" aria-label="Side panel"
            className={`shrink-0 overflow-hidden bg-panel transition-[width] duration-200 ease-out border-l border-line ${panelCollapsed ? 'w-0' : 'w-[400px]'}`}>
            <div className="flex h-full w-[400px] flex-col" inert={panelCollapsed}>
              <div className="flex border-b border-line" role="tablist" aria-label="Studio panels">
                {tabs.map(({ id, label, badge }) => (
                  <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`relative -mb-px flex-1 border-b-2 px-2 py-2.5 text-[12.5px] ${tab === id ? 'border-accent text-fg' : 'border-transparent text-muted hover:text-fg'}`}>
                    {label}{badge && <span className="ml-1 rounded-full bg-err px-1.5 font-sans tabular-nums text-[10px] text-ink">{badge}</span>}
                  </button>
                ))}
              </div>
              <div className="flex-1 overflow-y-auto" role="tabpanel">{panel(tab)}</div>
            </div>
          </aside>
        )}
      </div>

      {!desktop && (
        <>
          {sheet && (
            <div className="fixed inset-x-0 bottom-14 z-40 flex max-h-[72dvh] flex-col rounded-t-xl border-t border-line bg-panel shadow-2xl" role="dialog" aria-label={sheet}>
              <div className="flex items-center justify-between border-b border-line px-4 py-2">
                <span className="text-sm font-medium capitalize">{sheet === 'validate' ? 'Validation' : sheet}</span>
                <button aria-label="Close panel" onClick={() => setSheet(null)}><X size={18} /></button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">{sheet === 'library' ? <ComponentLibrary onAdded={() => setSheet(null)} /> : panel(sheet)}</div>
            </div>
          )}
          <nav className="fixed inset-x-0 bottom-0 z-40 flex h-14 border-t border-line bg-panel" aria-label="Studio panels">
            {[{ id: 'library' as const, label: 'Library', icon: Layers }, ...tabs].map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setSheet(sheet === id ? null : id)} aria-pressed={sheet === id} className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] ${sheet === id ? 'text-accent' : 'text-muted'}`}>
                <Icon size={17} />{label}
              </button>
            ))}
          </nav>
          <div className="h-14 shrink-0" />
        </>
      )}
      {toast && <div role="status" className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-md border border-line bg-raised px-4 py-2 text-sm shadow-xl">{toast}</div>}
    </main>
  );
}
