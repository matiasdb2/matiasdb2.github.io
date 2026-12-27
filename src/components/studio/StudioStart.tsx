import { ArrowRight, Compass, GraduationCap, History, SquareDashed, X } from 'lucide-react';
import { Button } from '../ui';
import { siteNumberLocale, tr } from '../../i18n/site';

/**
 * The starting point for an empty canvas: one line on what the Studio is for, then three
 * real actions. Dismissible, never a blocking tour, and never shown over an opened design.
 * When this browser holds a saved design, resuming it comes first.
 */
export function StudioStart({ resume, onResume, onLearn, onExplore, onBlank, onDismiss }: {
  resume?: { name: string; savedAt: string };
  onResume?: () => void;
  onLearn: () => void;
  onExplore: () => void;
  onBlank: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="pointer-events-auto relative w-[min(30rem,calc(100vw-2rem))] rounded-card border border-line bg-panel p-5 shadow-float" data-testid="studio-start" role="region" aria-label={tr('Start in the Studio')}>
      <button type="button" onClick={onDismiss} aria-label={tr('Dismiss the starting point')} title={tr('Dismiss')}
        className="absolute top-2 right-2 grid h-7 w-7 place-items-center rounded text-muted hover:bg-raised hover:text-fg">
        <X size={15} aria-hidden />
      </button>
      <h2 className="pr-8 text-[22px] font-bold leading-tight tracking-[-0.02em] text-heading">{tr('Learn Azure data architecture by building it.')}</h2>
      <p className="mt-2 max-w-[46ch] text-[14px] leading-relaxed text-soft">{tr('Follow data from its source to a report. Select any service to understand what it contributes.')}</p>
      <div className="mt-4 flex flex-col gap-2">
        {resume && onResume && (
          <Button variant="primary" className="justify-start px-3 py-2 text-[14px]" onClick={onResume}>
            <History size={16} /> <span className="truncate">{tr('Resume “')}{resume.name}”</span>
            <span className="ml-auto shrink-0 text-[12px] opacity-80">{new Date(resume.savedAt).toLocaleDateString(siteNumberLocale())}</span>
          </Button>
        )}
        <Button variant={resume ? 'ghost' : 'primary'} className="justify-start px-3 py-2 text-[14px]" onClick={onLearn}>
          <GraduationCap size={16} />{tr(' Build your first data pipeline ')}<ArrowRight size={14} className="ml-auto" />
        </Button>
        <Button className="justify-start px-3 py-2 text-[14px]" onClick={onExplore}>
          <Compass size={16} />{tr(' Explore an example ')}<span className="ml-auto text-[12px] text-muted">{tr('reference design')}</span>
        </Button>
        <Button variant="subtle" className="justify-start px-3 py-2 text-[14px]" onClick={onBlank}>
          <SquareDashed size={16} />{tr(' Start with a blank canvas')}</Button>
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-muted">{tr('Guided practice takes about five minutes and opens its own example, so nothing you have saved is replaced.')}</p>
    </div>
  );
}
