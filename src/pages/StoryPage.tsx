import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Lock, Play, RotateCcw, Upload } from 'lucide-react';
import { LEVELS, getLevel } from '../data/story';
import { CHARACTERS } from '../data/story/characters';
import { isUnlocked, levelNumber, rankFor } from '../engine/story/progress';
import { LOCALE_NAMES, setLocale, useLocale, type MessageKey } from '../i18n';
import { Link, navigate, useLocation } from '../router';
import { useStory, getStoryStore } from '../store/story-store';
import { bestResults, planImport, serializeSave } from '../utils/story-save';
import { LevelScreen } from '../components/story/LevelScreen';
import { PixelSprite } from '../components/story/PixelSprite';
import { say } from '../components/story/text';
import { SettingsButton } from '../components/ui/SettingsDialog';

/** Story Mode: the level map at /story, a level at /story?level=L01. */
export default function StoryPage() {
  const { locale } = useLocale();
  const { search } = useLocation();
  // Select the save itself: deriving inside the selector would return a new object on every read.
  const save = useStory((s) => s.save);
  const best = useMemo(() => bestResults(save), [save]);
  const id = search.get('level');
  const level = id ? getLevel(id) : undefined;
  const open = level && isUnlocked(level.id, best);

  // Story Mode text follows the chosen language, so the page language does too while it is open.
  useEffect(() => {
    document.documentElement.lang = locale;
    return () => { document.documentElement.lang = 'en'; };
  }, [locale]);
  // An unknown or locked level goes back to the map.
  useEffect(() => { if (id && !open) navigate('/story', true); }, [id, open]);

  return open ? <LevelScreen level={level} /> : <LevelMap />;
}

function LevelMap() {
  const { locale, t } = useLocale();
  const save = useStory((s) => s.save);
  const best = bestResults(save);
  const rank = rankFor(best);
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const exportSave = () => {
    const url = URL.createObjectURL(new Blob([serializeSave(save)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'architecture-studio-story-save.json' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const loadSave = async (f: File | undefined) => {
    if (!f) return;
    const text = await f.text();
    const plan = planImport(text, getStoryStore().getState().save, locale);
    if (file.current) file.current.value = '';
    if (!plan.ok) return setMessage({ text: t(`save.error.${plan.error}` as MessageKey, { detail: plan.detail ?? '' }), error: true });
    if (plan.plan.overwrites && !confirm(t('story.confirmOverwrite'))) return;
    getStoryStore().getState().replaceSave(plan.plan.save);
    const other = plan.plan.otherLocale;
    if (other && confirm(t('story.confirmLocale', { language: LOCALE_NAMES[other] }))) setLocale(other);
    setMessage({ text: t('story.loaded'), error: false });
  };
  const reset = () => {
    if (confirm(t('story.confirmReset'))) { getStoryStore().getState().reset(); setMessage(null); }
  };

  const chapters = [...new Set(LEVELS.map((l) => l.chapter))];
  const btn = 'inline-flex items-center gap-1.5 rounded-control border border-line bg-panel px-3 py-1.5 text-[13px] text-fg hover:border-line-strong hover:bg-raised';

  return (
    <main id="main" lang={locale} className="mx-auto max-w-4xl px-5 py-10 sm:py-14" data-testid="story-map">
      <div className="flex flex-wrap items-end gap-5">
        <div className="flex -space-x-2" aria-hidden>
          {['ada', 'nico', 'marta', 'rulo', 'vale'].map((c) => <div key={c} className="rounded-control border border-line bg-raised p-1"><PixelSprite id={c} size={44} /></div>)}
        </div>
        <div className="min-w-0 grow basis-60">
          <h1 className="font-pixel text-[20px] leading-relaxed text-heading sm:text-[24px]">{t('story.title')}</h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-soft">{t('story.intro')}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-card border border-line bg-panel px-4 py-3">
        <label className="flex items-center gap-2 text-[13px] text-soft">
          {t('story.player')}
          <input key={save.playerName} defaultValue={save.playerName} maxLength={24} onBlur={(e) => getStoryStore().getState().setPlayerName(e.target.value)}
            className="w-36 rounded-control border border-line bg-ink px-2 py-1 text-[13px] text-fg" />
        </label>
        <div className="text-[13px] text-soft">{t('story.rank')}: <b className="font-semibold text-accent-fg" data-testid="story-rank">{t(`rank.${rank}` as MessageKey)}</b></div>
        <div className="ml-auto flex flex-wrap gap-2">
          <button type="button" onClick={exportSave} className={btn}><Download size={14} aria-hidden /> {t('story.export')}</button>
          <button type="button" onClick={() => file.current?.click()} className={btn}><Upload size={14} aria-hidden /> {t('story.load')}</button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" data-testid="story-load-input" onChange={(e) => void loadSave(e.target.files?.[0])} />
          <SettingsButton className={btn} />
        </div>
      </div>
      <p className="mt-2 text-[12.5px] text-muted">{t('story.storage')}</p>
      {message && <p role="status" className={`mt-2 text-[13px] ${message.error ? 'text-err' : 'text-ok'}`}>{message.text}</p>}

      {chapters.map((ch) => (
        <section key={ch} className="mt-8" aria-labelledby={`chapter-${ch}`}>
          <h2 id={`chapter-${ch}`} className="font-pixel text-[12px] leading-relaxed text-muted">{t('story.chapter', { n: ch })} · {t(`rank.${['novice', 'rookie', 'trainee', 'apprentice', 'engineer', 'senior', 'architect'][ch - 1]}` as MessageKey)}</h2>
          <ol className="mt-3 grid gap-3 sm:grid-cols-2">
            {LEVELS.filter((l) => l.chapter === ch).map((l) => {
              const unlocked = isUnlocked(l.id, best);
              const b = best[l.id];
              const npc = CHARACTERS[l.npc];
              return (
                <li key={l.id} data-level={l.id} className={`flex gap-3 rounded-card border bg-panel p-4 ${unlocked ? 'border-line' : 'border-dashed border-line opacity-70'} ${l.boss ? 'sm:col-span-2' : ''}`}>
                  <div className="self-start shrink-0 rounded-control border border-line bg-raised p-1"><PixelSprite id={npc.id} size={40} className={unlocked ? '' : 'grayscale'} /></div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11.5px] text-muted">{t('story.level', { n: levelNumber(l.id) })}{l.boss ? ` · ${t('story.boss')}` : ''} · {npc.name}</div>
                    <h3 className="mt-0.5 text-[15px] font-semibold text-heading">{say(l.title, locale)}</h3>
                    <p className="mt-0.5 text-[13px] text-soft">{say(l.concept, locale)}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      {unlocked ? (
                        <Link to={`/story?level=${l.id}`} className="inline-flex items-center gap-1.5 rounded-control border border-primary bg-primary px-3 py-1.5 text-[13px] font-medium text-on-primary hover:bg-primary-hover"
                          aria-label={`${t(b ? 'story.replay' : 'story.play')}: ${say(l.title, locale)}`}>
                          <Play size={13} aria-hidden /> {t(b ? 'story.replay' : 'story.play')}
                        </Link>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-muted"><Lock size={13} aria-hidden /> {t('story.locked')}</span>
                      )}
                      {b && <span className="font-sans text-[12.5px] tabular-nums text-soft" data-testid={`best-${l.id}`}>{t('story.best', { grade: b.grade, score: b.score })}</span>}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
      {rank === 'principal' && (
        <p className="mt-6 text-[14px] text-soft" data-testid="story-finished">
          {t('story.finished')} <Link to="/studio" className="text-accent-fg underline underline-offset-2">{t('story.openFree')}</Link>
        </p>
      )}
      <button type="button" onClick={reset} className="mt-6 inline-flex items-center gap-1.5 text-[12.5px] text-muted underline-offset-2 hover:text-err hover:underline">
        <RotateCcw size={12} aria-hidden /> {t('story.reset')}
      </button>
    </main>
  );
}
