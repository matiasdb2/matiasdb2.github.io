import { ArrowLeft, ArrowRight, Check, CircleHelp, Lightbulb, LogOut, X } from 'lucide-react';
import type { Lesson } from '../../types/lesson';
import type { LessonProgress } from '../../engine/lesson';
import { Button, SectionLabel } from '../ui';
import { tr, tx } from '../../i18n/site';

/**
 * The guided exercise in the side panel: one objective, one action, a reason, a hint on
 * request, and feedback taken from the design itself. Explanatory steps say so instead of
 * pretending to validate anything.
 */
export function LessonPanel({ lesson, progress, stepIndex, hintShown, onGo, onToggleHint, onExit }: {
  lesson: Lesson;
  progress: LessonProgress;
  stepIndex: number;
  hintShown: boolean;
  onGo: (index: number) => void;
  onToggleHint: () => void;
  onExit: () => void;
}) {
  const finished = stepIndex >= lesson.steps.length;
  const step = finished ? null : lesson.steps[stepIndex];
  const state = finished ? null : progress.steps[stepIndex];
  const manual = step?.check.kind === 'manual';
  const canAdvance = finished || manual || !!state?.done;
  const last = stepIndex === lesson.steps.length - 1;

  if (finished) {
    return (
      <div className="space-y-4 p-4" data-testid="lesson-summary">
        <div>
          <SectionLabel>{tr('Lesson complete')}</SectionLabel>
          <h2 className="text-[17px] font-semibold leading-tight text-heading">{lesson.title}</h2>
          <p className="mt-1.5 text-[14px] leading-relaxed text-soft">{tr('One design that works, not the only correct answer. Here is what each part does.')}</p>
        </div>
        <dl className="space-y-2 rounded-control border border-line bg-ink p-3 text-[13.5px]">
          {([[tr('Stores'), lesson.summary.stores], [tr('Moves'), lesson.summary.moves], [tr('Processes'), lesson.summary.processes], [tr('Serves'), lesson.summary.serves]] as const).map(([label, body]) => (
            <div key={label}>
              <dt className="font-sans text-[10.5px] font-semibold uppercase tracking-[0.08em] text-muted">{label}</dt>
              <dd className="mt-0.5 leading-relaxed text-soft">{body}</dd>
            </div>
          ))}
        </dl>
        <div className="rounded-control border border-accent/50 bg-accent/10 p-3 text-[13.5px]">
          <p className="flex items-center gap-1.5 font-medium text-fg"><Lightbulb size={14} className="text-accent-fg" aria-hidden />{tr(' Try this next')}</p>
          <p className="mt-1 leading-relaxed text-soft">{lesson.nextQuestion}</p>
          <p className="mt-2 leading-relaxed text-soft">{tr('Access, monitoring and failure recovery are the next design questions.')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={onExit}>{tr('Continue in free build')}</Button>
          <Button onClick={() => onGo(lesson.steps.length - 1)}><ArrowLeft size={14} />{tr(' Back to the last step')}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col" data-testid="lesson-panel">
      <div className="border-b border-line p-4">
        <SectionLabel>{tr('Guided lesson')}</SectionLabel>
        <h2 className="text-[17px] font-semibold leading-tight text-heading">{lesson.title}</h2>
        <p className="mt-1.5 text-[13px] leading-relaxed text-soft">{lesson.problem}</p>
        <div className="mt-3 flex items-center gap-2">
          <span className="font-sans text-[11px] font-semibold uppercase tracking-[0.06em] text-muted tabular-nums">{tr('Step ')}{stepIndex + 1}{tr(' of ')}{lesson.steps.length}</span>
          <div className="flex flex-1 gap-1" aria-hidden>
            {lesson.steps.map((s, i) => (
              <span key={s.id} className={`h-1 flex-1 rounded-full ${progress.steps[i].done ? 'bg-ok' : i === stepIndex ? 'bg-primary' : 'bg-line'}`} />
            ))}
          </div>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <h3 className="text-[15px] font-semibold text-fg">{step!.title}</h3>
        <p className="mt-1 text-[15px] leading-relaxed text-soft">{step!.objective}</p>

        <div className="mt-4 space-y-3">
          <div>
            <SectionLabel>{tr('Do this')}</SectionLabel>
            <p className="text-[14px] leading-relaxed text-fg">{step!.action}</p>
          </div>
          <div>
            <SectionLabel>{tr('Why')}</SectionLabel>
            <p className="text-[14px] leading-relaxed text-soft">{step!.reason}</p>
          </div>
        </div>

        <div className={`mt-4 flex gap-2 rounded-control border p-3 text-[13.5px] leading-relaxed ${manual ? 'border-line bg-ink text-soft' : state!.done ? 'border-ok/40 bg-ok/5 text-fg' : 'border-line bg-ink text-soft'}`} data-testid="lesson-feedback" role="status">
          {manual
            ? <CircleHelp size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden />
            : state!.done
              ? <Check size={16} className="mt-0.5 shrink-0 text-ok" aria-hidden />
              : <CircleHelp size={16} className="mt-0.5 shrink-0 text-muted" aria-hidden />}
          <span>{manual ? tr('This step is explanatory: nothing is checked. Continue when you are ready.') : state!.detail}</span>
        </div>

        {!manual && (
          <div className="mt-3">
            <Button variant="subtle" onClick={onToggleHint} aria-expanded={hintShown}>
              <Lightbulb size={14} /> {hintShown ? tr('Hide hint') : tr('Show a hint')}
            </Button>
            {hintShown && <p className="mt-2 rounded-control border border-dashed border-line p-3 text-[13px] leading-relaxed text-soft" data-testid="lesson-hint">{step!.hint}</p>}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line p-3">
        <Button variant="subtle" onClick={onExit} title={tr('Leave the lesson; the design stays on the canvas')}><LogOut size={14} />{tr(' Exit')}</Button>
        <div className="flex gap-1.5">
          {stepIndex > 0 && <Button onClick={() => onGo(stepIndex - 1)} aria-label={tr('Previous step')}><ArrowLeft size={14} />{tr(' Back')}</Button>}
          <Button variant="primary" disabled={!canAdvance} onClick={() => onGo(stepIndex + 1)} title={canAdvance ? undefined : tr('Finish the action above to continue')}>
            {last ? tr('Finish') : manual ? tr('Continue') : tr('Next')} <ArrowRight size={14} />
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Compact progress shown on the canvas: which step, how far, and a way out. */
export function LessonStrip({ lesson, progress, stepIndex, onOpen, onExit }: {
  lesson: Lesson;
  progress: LessonProgress;
  stepIndex: number;
  onOpen: () => void;
  onExit: () => void;
}) {
  const finished = stepIndex >= lesson.steps.length;
  const title = finished ? tr('Lesson complete') : lesson.steps[stepIndex].title;
  return (
    <div className="pointer-events-auto flex items-center gap-2 rounded-control border border-primary/40 bg-panel px-2 py-1 font-sans text-[11px] text-soft shadow-card" data-testid="lesson-strip">
      <button type="button" onClick={onOpen} className="flex items-center gap-2 rounded px-1 py-0.5 hover:text-fg" aria-label={tx`Lesson step ${stepIndex + 1} of ${lesson.steps.length}: ${title}. Open the lesson panel.`}>
        <span className="font-semibold uppercase tracking-[0.06em] text-primary tabular-nums">{finished ? tr('Done') : `${stepIndex + 1}/${lesson.steps.length}`}</span>
        <span className="max-w-[16rem] truncate">{title}</span>
        <span className="flex gap-0.5" aria-hidden>
          {lesson.steps.map((s, i) => <span key={s.id} className={`h-1 w-2.5 rounded-full ${progress.steps[i].done ? 'bg-ok' : i === stepIndex ? 'bg-primary' : 'bg-line'}`} />)}
        </span>
      </button>
      <button type="button" onClick={onExit} aria-label={tr('Exit the lesson')} title={tr('Exit the lesson')} className="grid h-5 w-5 place-items-center rounded text-muted hover:bg-raised hover:text-fg">
        <X size={12} aria-hidden />
      </button>
    </div>
  );
}
