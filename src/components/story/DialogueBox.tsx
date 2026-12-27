import { useEffect, useRef, useState } from 'react';
import type { Line } from '../../types/story';
import { CHARACTERS, speakerName } from '../../data/story/characters';
import { useLocale } from '../../i18n';
import { play } from '../../sound';
import { useStory } from '../../store/story-store';
import { PixelSprite } from './PixelSprite';
import { say } from './text';

/**
 * Lines of dialogue, one at a time, with the speaker's portrait. `npc` speaks unless a line names
 * someone else. Calls `onDone` after the last line, or on Skip.
 */
export function DialogueBox({ lines, npc, onDone, doneLabel }: { lines: Line[]; npc: string; onDone: () => void; doneLabel?: string }) {
  const { locale, t } = useLocale();
  const playerName = useStory((s) => s.save.playerName);
  const [i, setI] = useState(0);
  const next = useRef<HTMLButtonElement>(null);
  useEffect(() => next.current?.focus(), [i]);
  const line = lines[i];
  if (!line) return null;
  const speaker = CHARACTERS[line.speaker ?? npc] ?? CHARACTERS[npc];
  const name = speakerName(speaker, playerName);
  const last = i === lines.length - 1;
  const forward = () => {
    if (last) return onDone();
    const after = lines[i + 1].speaker ?? npc;
    play('talk', after);
    setI(i + 1);
  };
  return (
    <section lang={locale} aria-label={name} aria-live="polite" data-testid="dialogue"
      className="animate-pop-in flex w-[min(40rem,calc(100vw-1.5rem))] gap-4 rounded-card border-2 border-line-strong bg-panel p-4 shadow-float">
      <div className="self-start shrink-0 rounded-control border border-line bg-raised p-1.5">
        <PixelSprite key={i} id={speaker.id} size={64} className="animate-talk" />
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="font-pixel text-[11px] leading-relaxed text-accent-fg">{name}</div>
        <p className="mt-2 flex-1 text-[15px] leading-relaxed text-fg">{say(line, locale, playerName)}</p>
        <div className="mt-3 flex items-center justify-end gap-2">
          <span className="mr-auto font-sans text-[12px] tabular-nums text-muted">{i + 1}/{lines.length}</span>
          {!last && <button type="button" onClick={onDone} className="rounded-control px-2.5 py-1.5 text-[13px] text-soft hover:bg-raised hover:text-fg">{t('story.skip')}</button>}
          <button ref={next} type="button" onClick={forward}
            className="rounded-control border border-primary bg-primary px-3 py-1.5 text-[13px] font-medium text-on-primary hover:bg-primary-hover">
            {last ? (doneLabel ?? t('story.start')) : t('story.next')}
          </button>
        </div>
      </div>
    </section>
  );
}
