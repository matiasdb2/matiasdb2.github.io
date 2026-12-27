import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { BookOpen, ChartColumn, GraduationCap, Layers, ShieldCheck, SlidersHorizontal, Gauge, X } from 'lucide-react';
import { evaluateArchitecture } from '../engine/evaluate';
import { evaluateLesson } from '../engine/lesson';
import { getScenario } from '../data/scenarios';
import { getLesson } from '../data/lessons';
import { referenceLakehouse } from '../data/samples/reference-lakehouse';
import { formatUSD, plural } from '../engine/requirements';
import { navigate, useLocation } from '../router';
import { persistence, useArchitectureStore } from '../store/architecture-store';
import { useLessonStore } from '../store/lesson-store';
import { ArchitectureCanvas } from '../components/architecture-canvas/ArchitectureCanvas';
import { ComponentLibrary } from '../components/component-library/ComponentLibrary';
import { Inspector } from '../components/properties-panel/Inspector';
import { ValidationPanel } from '../components/validation-panel/ValidationPanel';
import { BudgetDashboard } from '../components/budget-dashboard/BudgetDashboard';
import { Scorecard } from '../components/scorecard/Scorecard';
import { BriefPanel } from '../components/studio/BriefPanel';
import { StudioToolbar } from '../components/studio/StudioToolbar';
import { LessonPanel, LessonStrip } from '../components/studio/LessonPanel';
import { StudioStart } from '../components/studio/StudioStart';
import { useSessionFlag } from '../utils/use-session-flag';
import { ScoreRing } from '../components/ui';
import { STUDIO_TOUR, StudioTour, TOUR_DONE_KEY } from '../components/studio/StudioTour';
import { tr, tx } from '../i18n/site';

function tourSeen() {
  try { return localStorage.getItem(TOUR_DONE_KEY) === '1'; } catch { return true; }
}

type Tab = 'brief' | 'lesson' | 'inspect' | 'validate' | 'cost' | 'score';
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
  // Both side columns only when the canvas keeps enough room; below that the panel starts collapsed.
  const wide = useMediaQuery('(min-width: 1280px)');
  const [tab, setTab] = useState<Tab>('brief');
  const [sheet, setSheet] = useState<MobileSheet>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [panelCollapsed, setPanelCollapsed] = useSessionFlag('as.studio.panelCollapsed', !wide);
  const [startDismissed, setStartDismissed] = useSessionFlag('as.studio.startDismissed', false);
  // The tour opens once, on the first visit to the Studio in this browser.
  const [touring, setTouring] = useState(() => !tourSeen());
  const startTour = () => { setSheet(null); setPanelCollapsed(false); setTouring(true); };
  const endTour = () => { setTouring(false); try { localStorage.setItem(TOUR_DONE_KEY, '1'); } catch { /* storage unavailable */ } };

  const lessonId = useLessonStore((s) => s.lessonId);
  const stepIndex = useLessonStore((s) => s.stepIndex);
  const hintShown = useLessonStore((s) => s.hintShown);
  const lesson = getLesson(lessonId);
  const progress = useMemo(() => (lesson ? evaluateLesson(lesson, arch, selectedNodeId) : null), [lesson, arch, selectedNodeId]);

  // Read through a ref so that ending a lesson does not re-run the effect below and pull the
  // panel to Inspect just because something is still selected.
  const inLesson = useRef(false);
  inLesson.current = !!lesson;
  useEffect(() => {
    // A lesson keeps its own panel open: the strip on the canvas shows progress, and the
    // learner opens Inspect deliberately instead of being pulled out of the exercise.
    if (inLesson.current) return;
    if (selectedNodeId || selectedEdgeId) { setTab('inspect'); if (!desktop) setSheet('inspect'); }
  }, [selectedNodeId, selectedEdgeId, desktop]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('input, textarea, select')) return;
      if (e.key === 'Escape') setConnectFrom(null);
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); const s = useArchitectureStore.getState(); if (e.shiftKey) s.redo(); else s.undo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 3500); return () => clearTimeout(t); }, [toast]);

  const { counts } = evaluation.validation;
  const tabs: { id: Tab; label: string; icon: typeof BookOpen; badge?: string }[] = [
    { id: 'brief', label: tr('Brief'), icon: BookOpen },
    ...(lesson ? [{ id: 'lesson' as const, label: tr('Lesson'), icon: GraduationCap }] : []),
    { id: 'inspect', label: tr('Inspect'), icon: SlidersHorizontal },
    { id: 'validate', label: tr('Validation'), icon: ShieldCheck, badge: counts.error ? String(counts.error) : undefined },
    { id: 'cost', label: tr('Cost'), icon: ChartColumn },
    { id: 'score', label: tr('Score'), icon: Gauge },
  ];
  const sheetTitle = sheet === 'library' ? tr('Library') : tabs.find((t) => t.id === sheet)?.label;
  const panel = (t: Tab) => ({
    brief: <BriefPanel evaluation={evaluation} />,
    lesson: lesson && progress
      ? <LessonPanel lesson={lesson} progress={progress} stepIndex={stepIndex} hintShown={hintShown}
          onGo={(i) => useLessonStore.getState().go(i)} onToggleHint={() => useLessonStore.getState().toggleHint()} onExit={exitLesson} />
      : <BriefPanel evaluation={evaluation} />,
    inspect: <Inspector evaluation={evaluation} onStartConnect={(id) => setConnectFrom(id)} />,
    validate: <ValidationPanel evaluation={evaluation} />,
    cost: <BudgetDashboard evaluation={evaluation} />,
    score: <Scorecard evaluation={evaluation} />,
  })[t];
  const open = (t: Tab) => {
    if (!desktop) return setSheet(t);
    setTab(t);
    setPanelCollapsed(false);
  };

  /** The lesson opens its own example; the learner's design stays in undo history. */
  function startLesson() {
    const store = useArchitectureStore.getState();
    const l = getLesson('first-pipeline');
    if (!l) return;
    if ((store.arch.nodes.length || (store.arch.annotations ?? []).length) && !confirm(tr('Start the lesson in its own example? Your current design stays in undo history (Ctrl+Z) and in any saved copy.'))) return;
    store.loadArchitecture(l.start());
    useLessonStore.getState().start(l.id);
    setConnectFrom(null);
    setSheet(null);
    setPanelCollapsed(false);
    setTab('lesson');
  }
  function exitLesson() {
    useLessonStore.getState().exit();
    setSheet(null);
    setTab('brief');
  }
  const explore = () => {
    useArchitectureStore.getState().loadArchitecture(referenceLakehouse());
    setStartDismissed(true);
    setToast(tr('Reference design loaded'));
  };
  const onNodeClick = (id: string) => {
    if (!connectFrom) return;
    if (id !== connectFrom) {
      useArchitectureStore.getState().connect(connectFrom, id);
      setToast(tr('Connected'));
    }
    setConnectFrom(null);
  };

  const { cost, score } = evaluation;
  const overBudget = cost.utilization !== null && cost.utilization > 1;
  const cell = 'flex min-w-0 flex-col items-start rounded-[8px] px-3 py-2 text-left transition-colors duration-200 hover:bg-raised';
  const cellLabel = 'whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.08em] text-muted';
  const statusBar = (
    <div data-tour="status" aria-label={tr('Design status')}
      className="pointer-events-auto grid w-[22rem] max-w-[calc(100vw-1.5rem)] grid-cols-[1fr_1.1fr_auto] divide-x divide-line rounded-card border border-line-strong bg-panel p-1 font-sans tabular-nums shadow-float">
      <button onClick={() => open('validate')} className={cell}>
        <span className={cellLabel}>{tr('Validation')}</span>
        <span className={`mt-0.5 text-[15px] font-bold leading-tight ${counts.error ? 'text-err' : 'text-ok'}`}>{plural(counts.error, 'error')}</span>
        <span className={`text-[11.5px] ${counts.warning ? 'text-warn' : 'text-muted'}`}>{plural(counts.warning, 'warning')}</span>
      </button>
      <button onClick={() => open('cost')} className={cell} data-testid="status-cost">
        <span className={cellLabel}>{tr('Monthly cost')}</span>
        <span className={`mt-0.5 text-[15px] font-bold leading-tight ${overBudget ? 'text-err' : 'text-heading'}`}>{formatUSD(cost.total)}</span>
        <span className={`text-[11.5px] ${overBudget ? 'text-err' : 'text-muted'}`}>{cost.utilization !== null ? tx`${Math.round(cost.utilization * 100)}% of budget` : tr('estimate')}</span>
      </button>
      <button onClick={() => open('score')} className={`${cell} flex-row items-center gap-2`} data-testid="status-score">
        <span aria-hidden><ScoreRing score={score.overall} size={36} /></span>
        <span className="flex flex-col">
          <span className={cellLabel}>{tr('Score')}</span>
          <span className="text-[15px] font-bold leading-tight text-heading">{score.overall}<span className="sr-only">{tr(' of 100, ')}{tr(score.grade)}</span></span>
        </span>
      </button>
    </div>
  );

  const empty = !arch.nodes.length && !(arch.annotations ?? []).length;
  const latestSave = empty ? persistence.listSaves()[0] : undefined;
  const resume = () => {
    const a = latestSave && persistence.load(latestSave.id);
    if (!a) return;
    useArchitectureStore.getState().loadArchitecture(a);
    setToast(tx`Loaded "${latestSave!.name}"`);
  };
  const start = empty && !startDismissed && !lesson && !touring
    ? <StudioStart resume={latestSave} onResume={resume} onLearn={startLesson} onExplore={explore} onBlank={() => setStartDismissed(true)} onDismiss={() => setStartDismissed(true)} />
    : undefined;
  const lessonStrip = lesson && progress
    ? <LessonStrip lesson={lesson} progress={progress} stepIndex={stepIndex} onOpen={() => open('lesson')} onExit={exitLesson} />
    : undefined;

  return (
    <main id="main" className="flex h-[calc(100dvh-3.5rem)] flex-col">
      <h1 className="sr-only">{tr('Studio')}</h1>
      <StudioToolbar evaluation={evaluation} onValidate={() => open('validate')} onTour={startTour} flash={setToast}
        panel={desktop ? { collapsed: panelCollapsed, toggle: () => setPanelCollapsed(!panelCollapsed) } : undefined} />
      <div className="relative flex min-h-0 flex-1">
        {desktop && <aside className="w-64 shrink-0 border-r border-line bg-panel" data-tour="library"><ComponentLibrary /></aside>}
        <section className="relative min-w-0 flex-1" aria-label={tr('Canvas')} data-tour="canvas">
          <ArchitectureCanvas evaluation={evaluation} status={statusBar} lessonStrip={lessonStrip} start={start}
            connectFrom={connectFrom} onNodeClick={onNodeClick} onCancelConnect={() => setConnectFrom(null)} />
        </section>
        {desktop && (
          // Collapsing only animates the width: the panel stays mounted, so the active tab and
          // each tab's own state survive. React Flow's ResizeObserver picks up the new canvas size.
          <aside id="studio-side-panel" aria-label={tr('Side panel')}
            className={`shrink-0 overflow-hidden bg-panel transition-[width] duration-200 ease-out border-l border-line ${panelCollapsed ? 'w-0' : 'w-[400px]'}`}>
            <div className="flex h-full w-[400px] flex-col" inert={panelCollapsed}>
              <div className="flex border-b border-line" role="tablist" aria-label={tr('Studio panels')} data-tour="panels">
                {tabs.map(({ id, label, badge }) => (
                  <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`relative -mb-px flex-1 border-b-2 px-2 py-2.5 text-[12.5px] ${tab === id ? 'border-primary text-fg' : 'border-transparent text-muted hover:text-fg'}`}>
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
            <div className="fixed inset-x-0 bottom-14 z-40 flex max-h-[72dvh] flex-col rounded-t-xl border-t border-line bg-panel shadow-float" role="dialog" aria-label={sheetTitle}>
              <div className="flex items-center justify-between border-b border-line px-4 py-2">
                <span className="text-sm font-medium">{sheetTitle}</span>
                <button aria-label={tr('Close panel')} onClick={() => setSheet(null)}><X size={18} /></button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">{sheet === 'library' ? <ComponentLibrary onAdded={() => setSheet(null)} /> : panel(sheet)}</div>
            </div>
          )}
          <nav className="fixed inset-x-0 bottom-0 z-40 flex h-14 border-t border-line bg-panel" aria-label={tr('Studio panels')} data-tour="mobile-panels">
            {[{ id: 'library' as const, label: tr('Library'), icon: Layers }, ...tabs].map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => setSheet(sheet === id ? null : id)} aria-pressed={sheet === id} data-tour={id === 'library' ? 'mobile-library' : undefined} className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] ${sheet === id ? 'text-primary' : 'text-muted'}`}>
                <Icon size={17} />{label}
              </button>
            ))}
          </nav>
          <div className="h-14 shrink-0" />
        </>
      )}
      {touring && <StudioTour steps={STUDIO_TOUR} onClose={endTour} />}
      {toast && <div role="status" className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-control border border-line bg-raised px-4 py-2 text-sm shadow-float">{toast}</div>}
    </main>
  );
}
