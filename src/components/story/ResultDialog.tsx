import { useEffect, useRef } from 'react';
import { Check, Star, X } from 'lucide-react';
import type { Level, LevelResult } from '../../types/story';
import { CHARACTERS, speakerName } from '../../data/story/characters';
import { useLocale, type MessageKey } from '../../i18n';
import { useStory } from '../../store/story-store';
import { PixelSprite } from './PixelSprite';
import { say } from './text';

const CATEGORIES = ['flow', 'practice', 'cost'] as const;

/** The outcome of a submission: grade, points by category, each goal, bonus objectives, and what the NPC says. */
export function ResultDialog({ level, result, rankNote, onKeepEditing, onNext, onLevels }: {
  level: Level;
  result: LevelResult;
  /** Shown when this result finished a chapter. */
  rankNote?: string;
  onKeepEditing: () => void;
  onNext?: () => void;
  onLevels: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const { locale, t } = useLocale();
  const playerName = useStory((s) => s.save.playerName);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
    main.current?.focus(); // showModal() would pick the first control instead
  }, []);
  const passed = result.status === 'passed';
  const lines = passed ? level.dialogue.success : level.dialogue.failure;
  const goal = (id: string) => level.goals.find((g) => g.id === id)!;

  return (
    <dialog ref={ref} lang={locale} aria-labelledby="result-header" data-testid="story-result" onCancel={(e) => { e.preventDefault(); onKeepEditing(); }}
      className="m-auto w-[min(560px,94vw)] rounded-card border-2 border-line-strong bg-panel p-0 text-fg shadow-float backdrop:bg-black/50">
      {/* Focusable, so the keyboard can scroll it: it has no controls of its own. */}
      <div role="group" aria-labelledby="result-title" tabIndex={0} className="max-h-[78dvh] overflow-y-auto p-5 -outline-offset-2">
        <div id="result-header" className="flex items-baseline justify-between gap-3">
          <h2 id="result-title" className={`font-pixel text-[15px] leading-relaxed ${passed ? 'text-ok' : 'text-err'}`}>{t(passed ? 'story.passed' : 'story.failed')}</h2>
          <span className={`font-sans text-[15px] font-bold tabular-nums text-heading ${passed ? 'animate-stamp' : ''}`}>
            {passed && result.grade ? `${t('story.grade', { grade: result.grade })} · ` : ''}{t('story.score', { score: result.score })}
          </span>
        </div>
        {!passed && <p className="mt-1 text-[13px] text-soft">{t('story.failedNote')}</p>}
        {rankNote && <p className="mt-2 rounded-control border border-accent/50 bg-accent/5 px-3 py-2 text-[13px] font-medium text-accent-fg">{rankNote}</p>}

        <div className="mt-4 space-y-3">
          {lines.map((line, i) => {
            const who = CHARACTERS[line.speaker ?? level.npc];
            return (
              <div key={i} className="flex items-start gap-3">
                <div className="self-start shrink-0 rounded-control border border-line bg-raised p-1"><PixelSprite id={who.id} size={40} /></div>
                <p className="text-[14px] leading-relaxed text-fg"><span className="font-semibold">{speakerName(who, playerName)}: </span>{say(line, locale, playerName)}</p>
              </div>
            );
          })}
        </div>

        <dl className="mt-5 grid grid-cols-3 gap-2" aria-label={t('story.score', { score: result.score })}>
          {CATEGORIES.map((c) => (
            <div key={c} className="rounded-control border border-line px-3 py-2">
              <dt className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted">{t(`story.category.${c}` as MessageKey)}</dt>
              <dd className="mt-0.5 font-sans text-[15px] font-bold tabular-nums text-heading">{result.categories[c].points}<span className="text-[12px] font-normal text-muted">/{result.categories[c].max}</span></dd>
            </div>
          ))}
        </dl>
        {result.extras.penalty > 0 && <p className="mt-2 text-[12.5px] text-warn">{t('story.extras', { points: result.extras.penalty })}</p>}

        <ul className="mt-4 space-y-2">
          {result.goals.map((g, i) => (
            <li key={g.id} className="animate-pop-in flex items-start gap-2 text-[13px]" style={{ animationDelay: `${150 + i * 50}ms` }}>
              {g.met ? <Check size={15} className="mt-0.5 shrink-0 text-ok" aria-label={t('story.met')} role="img" /> : <X size={15} className="mt-0.5 shrink-0 text-err" aria-label={t('story.notMet')} role="img" />}
              <span>
                <span className="font-medium text-fg">{say(goal(g.id).label, locale)}</span>
                {g.mandatory && <span className="text-muted"> · {t('story.required')}</span>}
                {!g.met && <span className="mt-0.5 block text-soft">{say(goal(g.id).feedback, locale)}</span>}
              </span>
            </li>
          ))}
        </ul>
        {result.bonus.some((b) => b.met) && (
          <ul className="mt-3 space-y-1">
            {result.bonus.filter((b) => b.met).map((b) => (
              <li key={b.id} className="flex items-start gap-2 text-[13px] text-soft">
                <Star size={14} className="mt-0.5 shrink-0 fill-warn text-warn" aria-hidden />
                <span><span className="font-medium text-fg">{t('story.bonus')}: </span>{say(level.bonus.find((x) => x.id === b.id)!.label, locale)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-5 py-3">
        <button type="button" onClick={onLevels} className="mr-auto rounded-control px-2.5 py-1.5 text-[13px] text-soft hover:bg-raised hover:text-fg">{t('story.levels')}</button>
        <button type="button" ref={onNext ? undefined : main} onClick={onKeepEditing}
          className="rounded-control border border-line bg-panel px-3 py-1.5 text-[13px] font-medium text-fg hover:border-line-strong hover:bg-raised">{t('story.keepEditing')}</button>
        {onNext && (
          <button type="button" ref={main} onClick={onNext}
            className="rounded-control border border-primary bg-primary px-3 py-1.5 text-[13px] font-medium text-on-primary hover:bg-primary-hover">{t('story.nextLevel')}</button>
        )}
      </div>
    </dialog>
  );
}
