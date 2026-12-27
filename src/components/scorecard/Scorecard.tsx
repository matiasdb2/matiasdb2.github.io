import type { Evaluation } from '../../engine/evaluate';
import { ScoreRing, SectionLabel } from '../ui';
import { tr, tx } from '../../i18n/site';

function Bar({ value }: { value: number | null }) {
  if (value === null) return <span className="font-sans tabular-nums text-[11px] text-muted">{tr('n/a')}</span>;
  const color = value >= 90 ? 'bg-ok' : value >= 75 ? 'bg-primary' : value >= 60 ? 'bg-warn' : 'bg-err';
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 overflow-hidden rounded bg-line"><div className={`h-full ${color}`} style={{ width: `${value}%` }} /></div>
      <span className="w-7 text-right font-sans tabular-nums text-[12px]">{Math.round(value)}</span>
    </div>
  );
}

const list = (items: string[], empty: string) => (items.length ? <ul className="list-disc space-y-1 pl-4 text-[13px] text-soft marker:text-muted">{items.map((i) => <li key={i}>{i}</li>)}</ul> : <p className="text-[13px] text-muted">{empty}</p>);

export function Scorecard({ evaluation }: { evaluation: Evaluation }) {
  const s = evaluation.score;
  return (
    <div className="space-y-5 p-4" aria-label={tr('Architecture scorecard')}>
      <div className="flex items-center gap-4">
        <ScoreRing score={s.overall} size={76} />
        <div>
          <div className="text-lg font-semibold" data-testid="score-grade">{tr(s.grade)}</div>
          <div className="text-[12.5px] text-muted">{tr('Overall ')}{s.overall}/100{s.uncapped !== s.overall ? tx` (uncapped ${s.uncapped})` : ''}</div>
          <div className="text-[12.5px] text-muted" data-testid="score-coverage">{tr('Confidence: ')}<span className={s.coverage.confidence === 'high' ? 'text-ok' : s.coverage.confidence === 'medium' ? 'text-warn' : 'text-err'}>{tr(s.coverage.confidence)}</span>
            {s.coverage.unknown > 0 ? tx` · ${s.coverage.unknown} decision${s.coverage.unknown === 1 ? '' : 's'} needed` : tr(' · every check has an answer')}
          </div>
        </div>
      </div>
      {s.caps.length > 0 && (
        <div className="rounded-control border border-err/30 bg-err/5 p-3 text-[12.5px]">
          {s.caps.map((c) => <p key={c.reason} className="text-soft"><b className="text-err">{tr('Capped at ')}{c.limit}:</b> {c.reason}</p>)}
        </div>
      )}
      <section>
        <SectionLabel>{tr('Dimensions')}</SectionLabel>
        <ul className="space-y-2">
          {s.dimensions.map((d) => (
            <li key={d.dimension}>
              <div className="flex items-center justify-between gap-2 text-[13px]"><span>{d.label} <span className="font-sans tabular-nums text-[10.5px] text-muted">{Math.round(d.weight * 100)}%</span></span><Bar value={d.score} /></div>
              <p className="text-[11.5px] text-muted">{d.explanation}</p>
            </li>
          ))}
        </ul>
      </section>
      {s.failedRequirements.length > 0 && <section><SectionLabel>{tr('Failed requirements')}</SectionLabel>{list(s.failedRequirements, '')}</section>}
      <section><SectionLabel>{tr('Risks')}</SectionLabel>{list(s.risks, tr('No errors or warnings.'))}</section>
      <section><SectionLabel>{tr('Strengths')}</SectionLabel>{list(s.strengths, tr('Nothing verified yet.'))}</section>
      <section><SectionLabel>{tr('Suggested improvements')}</SectionLabel>{list(s.improvements, tr('No open improvements.'))}</section>
      <details className="rounded-control border border-line p-3">
        <summary className="cursor-pointer text-[13px]">{tr('How the score is calculated')}</summary>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-[12px] text-muted">{s.method.map((m) => <li key={m}>{m}</li>)}</ul>
      </details>
    </div>
  );
}
