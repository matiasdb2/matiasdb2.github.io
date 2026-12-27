import { GraduationCap } from 'lucide-react';
import { AZ104_GROUPS, AZ104_SCOPE_NOTE, AZ104_STUDY_GUIDE, type Az104Note } from '../../data/az104';
import { useSessionFlag } from '../../utils/use-session-flag';
import { tr } from '../../i18n/site';

/** Session-scoped switch for the optional AZ-104 learning lens. Off by default. */
export function useAz104Lens() {
  return useSessionFlag('as.studio.az104', false);
}

export function Az104Toggle() {
  const [on, setOn] = useAz104Lens();
  return (
    <div className="text-[12px]">
      <label className="inline-flex cursor-pointer items-center gap-1.5 text-muted hover:text-fg">
        <input type="checkbox" className="accent-[var(--color-accent)]" checked={on} onChange={(e) => setOn(e.target.checked)} />
        <GraduationCap size={13} aria-hidden />{tr(' Show AZ-104 notes')}</label>
      {on && <p className="mt-1 text-[11.5px] text-muted">{AZ104_SCOPE_NOTE}</p>}
    </div>
  );
}

/** Compact "AZ-104 connection" box for a component or a finding. */
export function Az104Connection({ note }: { note: Az104Note }) {
  return (
    <div className="rounded-control border border-accent/40 bg-accent/5 px-2.5 py-2 text-[12.5px]" data-testid="az104-note">
      <p className="flex items-center gap-1.5 font-medium text-fg"><GraduationCap size={13} className="text-accent-fg" aria-hidden />{tr(' AZ-104 connection · ')}{AZ104_GROUPS[note.group]}</p>
      <ul className="mt-1 list-disc space-y-0.5 pl-4 text-soft">{note.skills.map((s) => <li key={s}>{s}</li>)}</ul>
      <p className="mt-1 text-soft">{note.why}</p>
      <a href={AZ104_STUDY_GUIDE} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[12px] text-primary underline underline-offset-2 hover:text-primary-hover">{tr('AZ-104 study guide ↗')}</a>
    </div>
  );
}
