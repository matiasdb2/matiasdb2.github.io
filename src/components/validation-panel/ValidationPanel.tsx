import { useState } from 'react';
import { CircleCheck, CircleX } from 'lucide-react';
import type { Finding, Severity } from '../../types';
import { getComponent } from '../../data/components';
import type { Evaluation } from '../../engine/evaluate';
import { useArchitectureStore } from '../../store/architecture-store';
import { SEVERITY_STYLE, SectionLabel } from '../ui';
import { Az104Connection, Az104Toggle, useAz104Lens } from '../ui/Az104';
import { az104ForFinding } from '../../data/az104';
import { tr, tx } from '../../i18n/site';

function FindingItem({ f }: { f: Finding }) {
  const s = SEVERITY_STYLE[f.severity];
  const [lens] = useAz104Lens();
  const az104 = lens ? az104ForFinding(f.id) : undefined;
  return (
    <details className="group rounded-control border border-line bg-panel open:bg-raised" data-testid={`finding-${f.severity}`}>
      <summary className="flex cursor-pointer list-none items-start gap-2 px-3 py-2 text-[13px]">
        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${s.dot}`} aria-hidden />
        <span className="flex-1">
          {f.title}
          {f.rootCause && <span className="block text-[11.5px] text-muted" data-testid="finding-root-cause">{tr('Follows from: ')}{f.rootCause.title}</span>}
        </span>
        <span className={`font-sans tabular-nums text-[10px] uppercase ${s.text}`}>{s.label}</span>
      </summary>
      <div className="space-y-2 border-t border-line px-3 py-2.5 text-[13px] leading-relaxed">
        {f.rootCause && <p className="text-soft">{tr('Fixing “')}{f.rootCause.title}{tr('” resolves this too, so the score counts it once.')}</p>}
        <p><b className="font-medium text-fg">{tr('What: ')}</b><span className="text-soft">{f.what}</span></p>
        <p><b className="font-medium text-fg">{tr('Why it matters: ')}</b><span className="text-soft">{f.why}</span></p>
        {f.affectedRequirements?.length ? <p><b className="font-medium text-fg">{tr('Affects: ')}</b><span className="text-soft">{f.affectedRequirements.map((r) => r.title).join('; ')}</span></p> : null}
        {f.fix && <p><b className="font-medium text-fg">{f.severity === 'unknown' ? tr('To decide: ') : tr('How to fix: ')}</b><span className="text-soft">{f.fix}</span></p>}
        {f.assumption && <p><b className="font-medium text-fg">{tr('Assumed: ')}</b><span className="text-soft">{f.assumption}</span></p>}
        {f.evidence?.length ? (
          <div>
            <b className="font-medium text-fg">{tr('Based on:')}</b>
            <ul className="mt-0.5 list-disc space-y-0.5 pl-5 text-soft">{f.evidence.map((e) => <li key={e}>{e}</li>)}</ul>
          </div>
        ) : null}
        {f.docs?.length ? (
          <p className="flex flex-wrap gap-x-3 gap-y-1">
            {f.docs.map((d) => <a key={d.url} href={d.url} target="_blank" rel="noreferrer" className="text-[12px] text-primary underline underline-offset-2 hover:text-primary-hover">{d.label} ↗</a>)}
          </p>
        ) : null}
        {az104 && <Az104Connection note={az104} />}
        {f.suggestedComponents?.length ? (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {f.suggestedComponents.map((t) => {
              const d = getComponent(t);
              return d ? <button key={t} onClick={() => useArchitectureStore.getState().addNode(t)} className="rounded border border-line px-2 py-0.5 text-[12px] hover:border-primary hover:text-primary">+ {d.shortName}</button> : null;
            })}
          </div>
        ) : null}
        {f.nodeIds?.length ? <button className="text-[12px] text-muted underline underline-offset-2 hover:text-fg" onClick={() => useArchitectureStore.getState().select(f.nodeIds![0])}>{tr('Select on canvas')}</button> : null}
        <p className="font-sans tabular-nums text-[10.5px] text-muted">{tr('rule: ')}<span lang="en">{f.ruleId}</span>{tr(' · dimension: ')}{tr(f.dimension)}{f.basis ? ` · ${f.basis === 'requirement' ? tr('required by the workload') : tr('best practice')}` : ''}</p>
      </div>
    </details>
  );
}

// i18n: must | should | could | requirements | scalability | security | operations | cost | maintainability | cicd
const GROUP_LABEL: Record<Severity, string> = { error: tr('Errors'), warning: tr('Warnings'), recommendation: tr('Recommendations'), unknown: tr('Decisions needed'), passed: tr('Passed') };

export function ValidationPanel({ evaluation }: { evaluation: Evaluation }) {
  const { findings, counts, requirements, notRequired } = evaluation.validation;
  const [show, setShow] = useState<Severity | 'all'>('all');
  const groups: Severity[] = ['error', 'warning', 'recommendation', 'unknown', 'passed'];
  const notRequiredSection = notRequired.length > 0 ? (
    <section aria-label={tr('Not required for this workload')} data-testid="not-required" className="mb-3 mt-4 rounded-control border border-line bg-raised p-3">
      <SectionLabel>{tr('Not required for this workload')}</SectionLabel>
      <p className="mb-2 text-[12px] text-muted">{tr('Controls that are often added by habit. This design leaves them out, and the workload does not call for them. Adding them would add cost and work without raising the score.')}</p>
      <ul className="space-y-2 text-[12.5px]">
        {notRequired.map((n) => <li key={n.control}><span className="font-medium text-fg">{n.control}.</span> <span className="text-soft">{n.reason}</span></li>)}
      </ul>
    </section>
  ) : null;
  return (
    <div className="space-y-5 p-4" aria-label={tr('Validation results')}>
      {requirements.length > 0 && (
        <section>
          <SectionLabel>{tr('Scenario requirements · ')}{requirements.filter((r) => r.met).length}/{requirements.length}{tr(' met')}</SectionLabel>
          <ul className="space-y-1">
            {requirements.map((r) => (
              <li key={r.id} className="flex items-start gap-2 text-[13px]" title={r.detail} data-testid="requirement">
                {r.met ? <CircleCheck size={15} className="mt-0.5 shrink-0 text-ok" aria-label={tr('met')} /> : <CircleX size={15} className="mt-0.5 shrink-0 text-err" aria-label={tr('not met')} />}
                <span className="flex-1">
                  {r.title} <span className={`font-sans tabular-nums text-[10px] uppercase ${r.priority === 'must' ? 'text-err' : 'text-muted'}`}>{tr(r.priority)}</span>
                  <span className="block text-[11.5px] text-muted">{r.detail}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label={tr('Filter findings')}>
          {(['all', ...groups] as const).map((g) => (
            <button key={g} onClick={() => setShow(g)} aria-pressed={show === g} className={`rounded-full border px-2.5 py-0.5 text-[12px] ${show === g ? 'border-primary bg-primary/10 text-primary' : 'border-line text-muted hover:text-fg'}`}>
              {g === 'all' ? tx`All ${findings.length}` : `${SEVERITY_STYLE[g].label} ${counts[g]}`}
            </button>
          ))}
        </div>
        <div className="mb-3"><Az104Toggle /></div>
        {findings.length === 0 && <p className="text-[13px] text-muted">{tr('Add components to see validation results.')}</p>}
        {groups.filter((g) => show === 'all' || show === g).map((g) => {
          const items = findings.filter((f) => f.severity === g);
          // Shown before the passed checks, where it is still in view.
          const before = g === 'passed' && show === 'all' ? notRequiredSection : null;
          if (!items.length) return before;
          return (
            <div key={g} className="mt-3">
              {before}
              <div className={`mb-1.5 font-sans tabular-nums text-[11px] uppercase ${SEVERITY_STYLE[g].text}`}>{GROUP_LABEL[g]} · {items.length}</div>
              <div className="space-y-1.5">{items.map((f) => <FindingItem key={f.id} f={f} />)}</div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
