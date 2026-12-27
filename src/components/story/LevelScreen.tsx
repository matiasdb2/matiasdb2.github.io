import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { ArrowLeft, Layers, ListChecks, RotateCcw, Send, SlidersHorizontal, X } from 'lucide-react';
import type { Architecture } from '../../types';
import type { Level, LevelResult } from '../../types/story';
import { availableSettings, availableTypes, nextLevel } from '../../data/story';
import { tr } from '../../i18n/site';
import { relabel } from '../../data/story/labels';
import { createArchitecture } from '../../engine/architecture';
import { evaluateArchitecture } from '../../engine/evaluate';
import { evaluateStoryCheck } from '../../engine/story/checks';
import { levelNumber, rankFor } from '../../engine/story/progress';
import { scoreLevel } from '../../engine/story/scoring';
import { useLocale, type MessageKey } from '../../i18n';
import { play } from '../../sound';
import { navigate } from '../../router';
import { ArchitectureStoreContext, createArchitectureStore, useArch } from '../../store/architecture-store';
import { getStoryStore } from '../../store/story-store';
import { bestResults } from '../../utils/story-save';
import { ArchitectureCanvas } from '../architecture-canvas/ArchitectureCanvas';
import { ComponentLibrary } from '../component-library/ComponentLibrary';
import { Inspector } from '../properties-panel/Inspector';
import { DialogueBox } from './DialogueBox';
import { GoalsPanel } from './GoalsPanel';
import { ResultDialog } from './ResultDialog';
import { SoundButton } from './SoundButton';
import { say } from './text';

type Panel = 'goals' | 'inspect';
type Sheet = Panel | 'components' | null;

function useMediaQuery(q: string) {
  return useSyncExternalStore(
    (cb) => { const m = matchMedia(q); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => matchMedia(q).matches,
    () => true,
  );
}

const fresh = (level: Level): Architecture => structuredClone(level.start ?? createArchitecture({ mode: 'free', scenarioId: null, name: level.title.en }));

/**
 * One level: the intro dialogue, the canvas with the level's palette, goals and hints, and
 * Submit. The design lives in its own store (never Free Mode's) and is kept in the story save,
 * so leaving and coming back resumes it.
 */
export function LevelScreen({ level }: { level: Level }) {
  const { locale } = useLocale();
  const api = useMemo(() => createArchitectureStore(relabel(getStoryStore().getState().save.levels[level.id]?.diagram ?? fresh(level), locale)), [level, locale]);
  return (
    <ArchitectureStoreContext.Provider value={api}>
      <LevelView key={level.id} level={level} api={api} />
    </ArchitectureStoreContext.Provider>
  );
}

function LevelView({ level, api }: { level: Level; api: ReturnType<typeof createArchitectureStore> }) {
  const { locale, t } = useLocale();
  const arch = useArch((s) => s.arch);
  const selectedNodeId = useArch((s) => s.selectedNodeId);
  const selectedEdgeId = useArch((s) => s.selectedEdgeId);
  const evaluation = useMemo(() => evaluateArchitecture(arch), [arch]);
  const palette = useMemo(() => availableTypes(level.id), [level.id]);
  const storySettings = useMemo(() => availableSettings(level.id), [level.id]);
  // The canvas and the Inspector show only errors here: milder Free Mode findings can ask for things
  // the level has not taught or unlocked yet, or that cost points. Goals still read every finding.
  const shown = useMemo(() => ({
    ...evaluation,
    validation: { ...evaluation.validation, findings: evaluation.validation.findings.filter((f) => f.severity === 'error') },
  }), [evaluation]);
  const desktop = useMediaQuery('(min-width: 1024px)');
  const [panel, setPanel] = useState<Panel>('goals');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [intro, setIntro] = useState(true);
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [result, setResult] = useState<LevelResult | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [rankNote, setRankNote] = useState<string | undefined>();
  const next = nextLevel(level.id);
  const title = useRef<HTMLHeadingElement>(null);
  const tabs = useRef<HTMLDivElement>(null);
  const closeSheet = useRef<HTMLButtonElement>(null);
  const sheetButtons = useRef<Partial<Record<NonNullable<Sheet>, HTMLButtonElement | null>>>({});
  // Focus follows what opens and closes, so the keyboard and a screen reader keep their place.
  const openedSheet = useRef<Sheet>(null);
  useEffect(() => {
    if (sheet) closeSheet.current?.focus();
    else if (openedSheet.current && (document.activeElement === document.body || !document.activeElement)) sheetButtons.current[openedSheet.current]?.focus();
    openedSheet.current = sheet;
  }, [sheet]);
  const endIntro = () => { setIntro(false); title.current?.focus(); };
  const onTabKey = (e: ReactKeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    setPanel(panel === 'goals' ? 'inspect' : 'goals');
    tabs.current?.querySelector<HTMLElement>('[role=tab][aria-selected=false]')?.focus();
  };

  // Keep the design in the save as the player works, and remember where they are.
  useEffect(() => {
    getStoryStore().getState().goToLevel(level.id);
    return api.subscribe((s, prev) => {
      if (s.arch === prev.arch) return;
      getStoryStore().getState().keepDiagram(level.id, s.arch);
      // One more connection or component. A restart changes many at once and stays silent.
      if (s.arch.edges.length === prev.arch.edges.length + 1) play('connect');
      else if (s.arch.nodes.length === prev.arch.nodes.length + 1) play('place');
    });
  }, [api, level.id]);

  useEffect(() => {
    if (selectedNodeId || selectedEdgeId) { setPanel('inspect'); if (!desktop) setSheet('inspect'); }
  }, [selectedNodeId, selectedEdgeId, desktop]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      if (e.key === 'Escape') { setConnectFrom(null); setSheet(null); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); const s = api.getState(); if (e.shiftKey) s.redo(); else s.undo(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [api]);

  // The first goal the design does not meet yet, for hints. Not shown as a score.
  const firstUnmet = useMemo(() => {
    const ctx = { arch, evaluation, budgetUSD: level.budgetUSD };
    return level.goals.find((g) => !evaluateStoryCheck(g.check, ctx))?.id ?? null;
  }, [arch, evaluation, level]);

  const submit = () => {
    const story = getStoryStore();
    const before = rankFor(bestResults(story.getState().save));
    const r = scoreLevel(level, arch);
    story.getState().recordResult(r, arch);
    const after = rankFor(bestResults(story.getState().save));
    setRankNote(after !== before ? t('story.chapterDone', { n: level.chapter, rank: t(`rank.${after}` as MessageKey) }) : undefined);
    play(r.status !== 'passed' ? 'fail' : after !== before ? 'rank' : 'pass');
    setResult(r);
    setShowResult(true);
    setSheet(null);
    setPanel('goals');
  };
  const restart = () => {
    if (!confirm(t('story.confirmRestart'))) return;
    api.getState().loadArchitecture(relabel(fresh(level), locale));
    setResult(null);
    setConnectFrom(null);
  };
  const onNodeClick = (id: string) => {
    if (!connectFrom) return;
    if (id !== connectFrom) api.getState().connect(connectFrom, id);
    setConnectFrom(null);
  };

  const panelBody = (p: Panel) => p === 'goals'
    ? <GoalsPanel level={level} result={result} firstUnmet={firstUnmet} cost={evaluation.cost.total} />
    : <div><Inspector evaluation={shown} storySettings={storySettings} onStartConnect={(id) => { setConnectFrom(id); setSheet(null); }} /></div>;
  const library = <ComponentLibrary allowedTypes={palette} onAdded={() => setSheet(null)} />;
  const submitButton = (cls: string) => (
    <button type="button" onClick={submit} className={`inline-flex items-center justify-center gap-1.5 rounded-control border border-primary bg-primary font-medium text-on-primary hover:bg-primary-hover ${cls}`}>
      <Send size={14} aria-hidden /> {t('story.submit')}
    </button>
  );

  return (
    <main id="main" lang={locale} className="flex h-[calc(100dvh-3.5rem)] flex-col" data-testid="story-level">
      <header className="flex items-center gap-3 border-b border-line bg-panel px-3 py-2">
        <button type="button" onClick={() => navigate('/story')} className="inline-flex items-center gap-1 rounded-control px-2 py-1.5 text-[13px] text-soft hover:bg-raised hover:text-fg">
          <ArrowLeft size={14} aria-hidden /> <span className="sr-only sm:not-sr-only">{t('story.levels')}</span>
        </button>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] text-muted">{t('story.chapter', { n: level.chapter })} · {t('story.level', { n: levelNumber(level.id) })}{level.boss ? ` · ${t('story.boss')}` : ''}</div>
          <h1 ref={title} tabIndex={-1} className="truncate font-pixel text-[12px] leading-relaxed text-heading sm:text-[13px]">{say(level.title, locale)}</h1>
        </div>
        <SoundButton className="inline-flex items-center rounded-control border border-line px-2.5 py-2 text-soft hover:border-line-strong hover:text-fg" />
        <button type="button" onClick={restart} title={t('story.restart')} aria-label={t('story.restart')}
          className="inline-flex items-center gap-1.5 rounded-control border border-line px-2.5 py-1.5 text-[13px] text-soft hover:border-line-strong hover:text-fg">
          <RotateCcw size={14} aria-hidden /><span className="hidden sm:inline">{t('story.restart')}</span>
        </button>
        {desktop && submitButton('px-3 py-1.5 text-[13px]')}
      </header>

      <div className="relative flex min-h-0 flex-1">
        {desktop && <aside className="w-60 shrink-0 border-r border-line bg-panel" aria-label={t('story.components')}><div className="h-full">{library}</div></aside>}
        <section className="relative min-w-0 flex-1" aria-label={tr('Canvas')}>
          <ArchitectureCanvas evaluation={shown} allowedTypes={palette} connectFrom={connectFrom} onNodeClick={onNodeClick} onCancelConnect={() => setConnectFrom(null)} />
          {intro && (
            <div className="absolute inset-x-0 bottom-4 z-20 flex justify-center px-3">
              <DialogueBox lines={level.dialogue.intro} npc={level.npc} onDone={endIntro} />
            </div>
          )}
        </section>
        {desktop && (
          <aside className="flex w-[360px] shrink-0 flex-col border-l border-line bg-panel" aria-label={t('story.goals')}>
            <div ref={tabs} className="flex border-b border-line" role="tablist" aria-label={t('story.panels')} onKeyDown={onTabKey}>
              {(['goals', 'inspect'] as const).map((p) => (
                <button key={p} id={`story-tab-${p}`} role="tab" aria-selected={panel === p} aria-controls="story-panel" tabIndex={panel === p ? 0 : -1} onClick={() => setPanel(p)}
                  className={`-mb-px flex-1 border-b-2 px-2 py-2.5 text-[12.5px] ${panel === p ? 'border-primary text-fg' : 'border-transparent text-muted hover:text-fg'}`}>
                  {t(p === 'goals' ? 'story.goals' : 'story.inspect')}
                </button>
              ))}
            </div>
            <div id="story-panel" className="flex-1 overflow-y-auto" role="tabpanel" aria-labelledby={`story-tab-${panel}`}>{panelBody(panel)}</div>
          </aside>
        )}
      </div>

      {!desktop && (
        <>
          {sheet && (
            <div className="fixed inset-x-0 bottom-14 z-40 flex max-h-[72dvh] flex-col rounded-t-xl border-t border-line bg-panel shadow-float" role="dialog"
              aria-label={t(sheet === 'components' ? 'story.components' : sheet === 'goals' ? 'story.goals' : 'story.inspect')}>
              <div className="flex items-center justify-end border-b border-line px-4 py-2">
                <button ref={closeSheet} aria-label={t('settings.close')} onClick={() => setSheet(null)}><X size={18} /></button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">{sheet === 'components' ? <div>{library}</div> : panelBody(sheet)}</div>
            </div>
          )}
          <nav className="fixed inset-x-0 bottom-0 z-40 flex h-14 border-t border-line bg-panel" aria-label={t('story.panels')}>
            {([['components', Layers, 'story.components'], ['goals', ListChecks, 'story.goals'], ['inspect', SlidersHorizontal, 'story.inspect']] as const).map(([id, Icon, key]) => (
              <button key={id} ref={(b) => { sheetButtons.current[id] = b; }} onClick={() => setSheet(sheet === id ? null : id)} aria-pressed={sheet === id}
                className={`flex flex-1 flex-col items-center justify-center gap-0.5 text-[10.5px] ${sheet === id ? 'text-primary' : 'text-muted'}`}>
                <Icon size={17} aria-hidden />{t(key)}
              </button>
            ))}
            <div className="flex flex-[1.4] items-center px-2">{submitButton('h-10 w-full px-2 text-[12.5px]')}</div>
          </nav>
          <div className="h-14 shrink-0" />
        </>
      )}

      {showResult && result && (
        <ResultDialog level={level} result={result} rankNote={rankNote}
          onKeepEditing={() => setShowResult(false)}
          onNext={result.status === 'passed' && next ? () => navigate(`/story?level=${next.id}`) : undefined}
          onLevels={() => navigate('/story')} />
      )}
    </main>
  );
}
