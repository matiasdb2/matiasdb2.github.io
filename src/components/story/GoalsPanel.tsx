import { useState } from 'react';
import { Check, Lightbulb, Star, X } from 'lucide-react';
import type { Level, LevelResult } from '../../types/story';
import { useLocale, type Locale, type MessageKey } from '../../i18n';
import { normalizeEnvironments } from '../../engine/environments';
import { useArch, useArchitectureApi } from '../../store/architecture-store';
import { say } from './text';

/** US$1,000 in English and US$1.000 in Spanish, as the level texts write it. */
const dollars = (n: number, locale: Locale) => `US$${Math.round(n).toLocaleString(locale === 'es' ? 'es-AR' : 'en-US')}`;

const ENVIRONMENTS = ['dev', 'test', 'prod'];

/** The environments of the design. Production is always there: it is what the shops use. */
function EnvironmentPicker() {
  const { t } = useLocale();
  const envs = useArch((s) => s.arch.settings.environments);
  const api = useArchitectureApi();
  const toggle = (e: string, on: boolean) => api.getState().setEnvironments(normalizeEnvironments(on ? [...envs, e] : envs.filter((x) => x !== e)));
  return (
    <fieldset className="mt-3 rounded-control border border-line bg-raised px-3 py-2 text-[13px]" data-testid="story-environments">
      <legend className="sr-only">{t('story.environments')}</legend>
      <p className="font-medium text-fg" aria-hidden>{t('story.environments')}</p>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {ENVIRONMENTS.map((e) => (
          <label key={e} className={`flex items-center gap-1.5 rounded-control border px-2.5 py-1 ${envs.includes(e) ? 'border-primary/60 text-fg' : 'border-line text-muted'} ${e === 'prod' ? '' : 'cursor-pointer'}`}>
            <input type="checkbox" className="accent-[var(--color-primary)]" checked={envs.includes(e)} disabled={e === 'prod'} onChange={(ev) => toggle(e, ev.target.checked)} />
            {e}
          </label>
        ))}
      </div>
      <p className="mt-1.5 text-[11.5px] text-muted">{t('story.environmentsNote')}</p>
    </fieldset>
  );
}

/**
 * The level's goals and bonus objectives. Goals show met or not met only after a submission;
 * until then the list is a checklist to work from. Hints are per goal, one tier at a time, for
 * the first goal the current design does not meet (`firstUnmet`, checked live). A level with a budget
 * also shows the current estimated cost (`cost`, US$ a month).
 */
export function GoalsPanel({ level, result, firstUnmet, cost }: { level: Level; result: LevelResult | null; firstUnmet: string | null; cost: number }) {
  const { locale, t } = useLocale();
  const [tiers, setTiers] = useState<Record<string, number>>({});
  // `none`: a hint was asked for while every goal looked met.
  const [shown, setShown] = useState<{ goal: string; tier: number } | 'none' | null>(null);
  const status = (id: string) => result?.goals.find((g) => g.id === id)?.met;
  const bonusMet = (id: string) => result?.bonus.find((b) => b.id === id)?.met;

  const showHint = () => {
    if (!firstUnmet) return setShown('none');
    const tier = Math.min((tiers[firstUnmet] ?? 0) + 1, 3);
    setTiers({ ...tiers, [firstUnmet]: tier });
    setShown({ goal: firstUnmet, tier });
  };
  const hintGoal = shown && shown !== 'none' ? level.goals.find((g) => g.id === shown.goal) : undefined;

  return (
    <div lang={locale} className="p-4" data-testid="story-goals">
      <h2 className="font-pixel text-[11px] leading-relaxed text-heading">{t('story.goals')}</h2>
      <p className="mt-1 text-[12.5px] text-muted">{t('story.goalsNote')}</p>
      {level.budgetUSD !== undefined && (
        <div className="mt-3 rounded-control border border-line bg-raised px-3 py-2 text-[13px] tabular-nums" data-testid="story-budget">
          <p className="font-medium text-fg">{t('story.cost', { cost: dollars(cost, locale) })}</p>
          <p className="mt-0.5 text-soft">{t('story.budget', { budget: dollars(level.budgetUSD, locale) })}</p>
        </div>
      )}
      {level.choosesEnvironments && <EnvironmentPicker />}
      <ul className="mt-3 space-y-2">
        {level.goals.map((g) => {
          const met = status(g.id);
          return (
            <li key={g.id} className="rounded-control border border-line bg-panel px-3 py-2" data-goal={g.id}>
              <div className="flex items-start gap-2">
                <span className="mt-0.5 shrink-0" aria-label={met === undefined ? undefined : met ? t('story.met') : t('story.notMet')} role={met === undefined ? undefined : 'img'}>
                  {met === undefined ? <span className="block h-3.5 w-3.5 rounded-full border border-line-strong" aria-hidden /> : met ? <Check size={15} className="text-ok" aria-hidden /> : <X size={15} className="text-err" aria-hidden />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-medium leading-snug text-fg">{say(g.label, locale)}</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    {t(`story.category.${g.category}` as MessageKey)}{g.mandatory && <> · <span className="font-medium text-soft">{t('story.required')}</span></>}
                  </p>
                  {met === false && <p className="mt-1.5 text-[12.5px] leading-relaxed text-soft">{say(g.feedback, locale)}</p>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-4">
        <button type="button" onClick={showHint}
          className="inline-flex items-center gap-1.5 rounded-control border border-line px-2.5 py-1.5 text-[13px] text-fg hover:border-line-strong hover:bg-raised">
          <Lightbulb size={14} className="text-accent-fg" aria-hidden /> {t('story.hint')}
        </button>
        <div aria-live="polite">
          {shown && shown !== 'none' && hintGoal && (
            <div key={`${shown.goal}-${shown.tier}`} className="animate-pop-in mt-2 rounded-control border border-accent/50 bg-accent/5 px-3 py-2" data-testid="story-hint">
              <p className="text-[11.5px] font-semibold text-accent-fg">{t('story.hintFor', { n: shown.tier, goal: say(hintGoal.label, locale) })}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-fg">{say(hintGoal.hints[shown.tier - 1], locale)}</p>
              {shown.tier === 3 && <p className="mt-1 text-[11.5px] text-muted">{t('story.hintsUsed')}</p>}
            </div>
          )}
          {shown === 'none' && <p className="mt-2 text-[12.5px] text-soft">{t('story.noHint')}</p>}
        </div>
      </div>

      {level.bonus.length > 0 && (
        <div className="mt-5">
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">{t('story.bonus')}</h3>
          <ul className="mt-2 space-y-1.5">
            {level.bonus.map((b) => (
              <li key={b.id} className="flex items-start gap-2 text-[13px] text-soft">
                <Star size={14} className={`mt-0.5 shrink-0 ${bonusMet(b.id) ? 'fill-warn text-warn' : 'text-muted'}`} aria-label={bonusMet(b.id) ? t('story.met') : undefined} role={bonusMet(b.id) ? 'img' : undefined} />
                {say(b.label, locale)}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
