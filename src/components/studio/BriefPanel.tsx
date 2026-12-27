import { useState } from 'react';
import { ChevronRight, Lightbulb } from 'lucide-react';
import type { WorkloadProfile } from '../../types';
import { CATEGORY_LABELS, getComponent } from '../../data/components';
import { getScenario } from '../../data/scenarios';
import { WORKLOAD_PRESETS, matchingPreset, presetProfile } from '../../data/workload-presets';
import { enterpriseGaps, formatUSD, plural } from '../../engine/requirements';
import { environmentRole, normalizeEnvironmentName, normalizeEnvironments } from '../../engine/environments';
import type { Evaluation } from '../../engine/evaluate';
import { assistant } from '../../engine/assistant';
import { Link } from '../../router';
import { useArchitectureStore } from '../../store/architecture-store';
import { Button, SectionLabel } from '../ui';
import { tr, tx } from '../../i18n/site';

const DEFAULT_ENVS = ['dev', 'test', 'prod'];
const ROLE_SHORT = { development: 'dev', 'pre-production': 'pre-prod', production: 'prod' } as const;

function Environments() {
  const envs = useArchitectureStore((s) => s.arch.settings.environments);
  const [draft, setDraft] = useState('');
  const set = (next: string[]) => useArchitectureStore.getState().setEnvironments(next);
  // Show the standard trio plus anything the design declares (uat, qa, staging, custom…).
  const shown = normalizeEnvironments([...DEFAULT_ENVS, ...envs]);
  const draftName = normalizeEnvironmentName(draft);
  const add = () => {
    if (!draftName) return;
    set([...envs, draftName]);
    setDraft('');
  };
  return (
    <section>
      <SectionLabel>{tr('Environments')}</SectionLabel>
      <div className="flex flex-wrap gap-2" role="group" aria-label={tr('Environments')}>
        {shown.map((e) => {
          const on = envs.includes(e);
          const role = environmentRole(e);
          const hint = role === null ? tr('role not recognised') : e === ROLE_SHORT[role] ? null : ROLE_SHORT[role];
          return (
            <label key={e} className={`flex cursor-pointer items-center gap-1.5 rounded-control border px-2.5 py-1 text-[13px] ${on ? 'border-primary/60 text-fg' : 'border-line text-muted'}`}>
              <input type="checkbox" className="accent-[var(--color-primary)]" checked={on} onChange={(ev) => set(ev.target.checked ? [...envs, e] : envs.filter((x) => x !== e))} />
              {e}
              {hint && <span className={`text-[11px] ${role === null ? 'text-warn' : 'text-muted'}`}>· {hint}</span>}
            </label>
          );
        })}
      </div>
      <form className="mt-2 flex gap-2" onSubmit={(ev) => { ev.preventDefault(); add(); }}>
        <input value={draft} onChange={(ev) => setDraft(ev.target.value)} placeholder={tr('Add environment (e.g. uat, qa)')} aria-label={tr('Add environment')}
          className="min-w-0 flex-1 rounded-control border border-line bg-ink px-2 py-1 text-[13px]" />
        <Button type="submit" variant="subtle" disabled={!draftName || envs.includes(draftName)}>{tr('Add')}</Button>
      </form>
      <p className="mt-1.5 text-[11.5px] text-muted">{tr('Every environment except production adds cost at the non-production sizing factor set in the Cost tab.')}</p>
    </section>
  );
}

const PROFILE_FLAGS: [keyof WorkloadProfile, string][] = [
  ['production', tr('Production workload')],
  ['streaming', tr('Streaming / event data')],
  ['onPremSources', tr('On-premises sources')],
  ['sensitiveData', tr('Sensitive data (PII, financial)')],
  ['regulated', tr('Regulated industry')],
  ['selfServiceBI', tr('Self-service BI')],
  ['dataQuality', tr('Data-quality rules required')],
  ['lineage', tr('Lineage required')],
  ['auditability', tr('Auditability required')],
  ['separationOfDuties', tr('Separation of duties')],
  ['seasonalPeaks', tr('Seasonal peaks')],
  ['aiWorkloads', tr('AI / ML workloads')],
];

const RESIDENCY_OPTIONS: [string, string][] = [['none', tr('No requirement')], ['data-onprem', tr('Some data stays on-premises')], ['processing-onprem', tr('Processing stays on-premises')], ['masked-only', tr('Only masked or aggregated data leaves')], ['cloud-store-only', tr('Cloud may store, not process')]];
const ALLOWED_OPTIONS: [string, string][] = [['allowed', tr('Allowed')], ['prohibited', tr('Prohibited')]];
const CRITICALITY_OPTIONS: [string, string][] = [['low', tr('Low')], ['medium', tr('Medium', 'criticality')], ['high', tr('High')]];
const OUTAGE_OPTIONS: [string, string][] = [['tolerate', tr('Can wait it out')], ['survive', tr('Must keep running')]];
const optionLabel = (options: [string, string][], value: string) => options.find(([v]) => v === value)?.[1] ?? value;

// i18n: allowed | prohibited | high | medium | low
/** Plain-language list of what the profile states, and which decisions it leaves open. */
function assumptionSummary(p: WorkloadProfile): { stated: string[]; unstated: string[] } {
  const stated: string[] = [p.production ? tr('Production workload') : tr('Not a production workload')];
  for (const [key, label] of PROFILE_FLAGS) if (key !== 'production' && p[key] === true) stated.push(label);
  stated.push(tx`${plural(p.requiredEnvironments, 'environment')} expected`);
  const unstated: string[] = [];
  if (p.retentionYears === null) unstated.push(tr('retention'));
  else stated.push(p.retentionYears === 0 ? tr('No retention requirement') : tx`Retention: ${plural(p.retentionYears, 'year')}`);
  if (p.residency) stated.push(tx`Residency: ${optionLabel(RESIDENCY_OPTIONS, p.residency).toLowerCase()}`); else unstated.push(tr('residency'));
  if (p.publicEgress) stated.push(tx`Public internet egress ${tr(p.publicEgress)}`); else unstated.push(tr('public egress'));
  if (p.crossBorder) stated.push(tx`Cross-border transfer ${tr(p.crossBorder)}`); else unstated.push(tr('cross-border transfer'));
  if (p.allowedRegions?.trim()) stated.push(tx`Allowed regions: ${p.allowedRegions.trim()}`);
  if (p.criticality) stated.push(tx`Criticality ${tr(p.criticality)}`); else unstated.push(tr('criticality'));
  if (p.regionalOutage) stated.push(tx`Regional outage: ${optionLabel(OUTAGE_OPTIONS, p.regionalOutage).toLowerCase()}`); else unstated.push(tr('regional outage'));
  if (p.rtoHours !== undefined) stated.push(tx`Recovery time objective ${p.rtoHours} h`); else unstated.push('RTO');
  if (p.rpoHours !== undefined) stated.push(tx`Recovery point objective ${p.rpoHours} h`); else unstated.push('RPO');
  if (p.peakIngressMBps > 0) stated.push(tx`Peak event ingress ${p.peakIngressMBps} MB/s`);
  if (p.dailyBatchTB > 0) stated.push(tx`Daily batch ${p.dailyBatchTB} TB`);
  if (p.streamingLatencySeconds > 0) stated.push(tx`Streaming latency target ${p.streamingLatencySeconds} s`);
  return { stated, unstated };
}

function FreeProfile() {
  const p = useArchitectureStore((s) => s.arch.profile);
  const set = useArchitectureStore.getState().setProfile;
  const optionalHours = (key: 'rtoHours' | 'rpoHours', label: string) => (
    <label className="flex items-center justify-between gap-2 py-1 text-[13px] text-soft">
      <span>{label}</span>
      <input type="number" min={0} max={720} step={0.5} placeholder={tr('not set')} aria-label={label} value={p[key] ?? ''} onChange={(e) => {
        if (e.target.value === '') { set({ [key]: undefined }); return; }
        const n = Number(e.target.value);
        if (Number.isFinite(n) && n >= 0 && n <= 720) set({ [key]: n });
      }} className="w-20 rounded border border-line bg-ink px-2 py-0.5 text-right font-sans tabular-nums text-[12px]" />
    </label>
  );
  const pick = (key: 'residency' | 'publicEgress' | 'crossBorder' | 'criticality' | 'regionalOutage', label: string, options: [string, string][]) => (
    <label className="flex items-center justify-between gap-2 py-1 text-[13px] text-soft">
      <span>{label}</span>
      <select aria-label={label} value={p[key] ?? ''} onChange={(e) => set({ [key]: e.target.value || undefined })}
        className="w-44 rounded border border-line bg-ink px-1 py-0.5 text-[12px]">
        <option value="">{tr('Not stated')}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  const num = (key: keyof WorkloadProfile, label: string, min: number, max: number) => (
    <label className="flex items-center justify-between gap-2 py-1 text-[13px] text-soft">{label}
      <input type="number" min={min} max={max} value={p[key] as number} onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= min && n <= max) set({ [key]: n }); }} className="w-20 rounded border border-line bg-ink px-2 py-0.5 text-right font-sans tabular-nums text-[12px]" />
    </label>
  );
  const preset = matchingPreset(p);
  const { stated, unstated } = assumptionSummary(p);
  return (
    <section>
      <SectionLabel>{tr('Workload context')}</SectionLabel>
      <p className="mb-2 text-[12px] text-muted">{tr('Free mode has no brief, so describe the workload. The validator adapts its rules (severity, required controls) to this context.')}</p>
      <label className="flex items-center justify-between gap-2 py-1 text-[13px] text-soft">
        <span>{tr('Start from a preset')}</span>
        <select aria-label={tr('Workload preset')} value={preset?.id ?? ''} onChange={(e) => {
          const next = WORKLOAD_PRESETS.find((x) => x.id === e.target.value);
          if (next) useArchitectureStore.getState().apply((a) => ({ ...a, profile: presetProfile(next) }));
        }} className="w-48 rounded border border-line bg-ink px-1 py-0.5 text-[12px]">
          {!preset && <option value="">{tr('Custom')}</option>}
          {WORKLOAD_PRESETS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
      </label>
      <p className="mt-1 text-[12px] text-muted">{preset ? preset.description : tr('Your own assumptions. Choosing a preset replaces them; you can still edit every value afterwards.')}</p>
      <div className="mt-3 rounded-control border border-line p-3 text-[12.5px]" data-testid="assumptions">
        <p className="font-medium">{tr('Assumptions')}</p>
        <ul className="mt-1.5 flex flex-wrap gap-1">{stated.map((s) => <li key={s} className="rounded border border-line px-1.5 py-0.5 text-[11.5px] text-soft">{s}</li>)}</ul>
        {unstated.length > 0 && <p className="mt-2 text-muted">{tr('Not stated: ')}{unstated.join(', ')}{tr('. The validator asks about these where they matter.')}</p>}
      </div>
      <details className="group mt-3">
        <summary className="flex cursor-pointer list-none items-center gap-1 text-[13px] font-medium text-soft hover:text-fg [&::-webkit-details-marker]:hidden">
          <ChevronRight size={14} className="transition-transform group-open:rotate-90" aria-hidden />{tr(' Edit assumptions')}</summary>
      <div className="mt-2 grid grid-cols-1 gap-x-3">
        {PROFILE_FLAGS.map(([key, label]) => (
          <label key={key} className="flex items-center justify-between py-1 text-[13px] text-soft">{label}
            <input type="checkbox" className="accent-[var(--color-primary)]" checked={p[key] === true} onChange={(e) => set({ [key]: e.target.checked })} />
          </label>
        ))}
        {num('requiredEnvironments', tr('Environments expected'), 1, 3)}
        <label className="flex items-center justify-between gap-2 py-1 text-[13px] text-soft">
          <span>{tr('Retention (years)')}<span className="block text-[11px] text-muted">{tr('Empty = not stated · 0 = no requirement')}</span></span>
          <input type="number" min={0} max={15} placeholder={tr('not set')} value={p.retentionYears ?? ''} onChange={(e) => {
            if (e.target.value === '') { set({ retentionYears: null }); return; }
            const n = Number(e.target.value);
            if (Number.isFinite(n) && n >= 0 && n <= 15) set({ retentionYears: n });
          }} className="w-20 rounded border border-line bg-ink px-2 py-0.5 text-right font-sans tabular-nums text-[12px]" />
        </label>
        {pick('residency', tr('Residency'), RESIDENCY_OPTIONS)}
        {pick('publicEgress', tr('Public internet egress'), ALLOWED_OPTIONS)}
        {pick('crossBorder', tr('Cross-border transfer'), ALLOWED_OPTIONS)}
        <label className="flex items-center justify-between gap-2 py-1 text-[13px] text-soft">
          <span>{tr('Allowed regions')}</span>
          <input value={p.allowedRegions ?? ''} placeholder={tr('e.g. Brazil South')} aria-label={tr('Allowed regions')} onChange={(e) => set({ allowedRegions: e.target.value || undefined })}
            className="w-40 rounded border border-line bg-ink px-2 py-0.5 text-[12px]" />
        </label>
        {pick('criticality', tr('Criticality'), CRITICALITY_OPTIONS)}
        {pick('regionalOutage', tr('Regional outage'), OUTAGE_OPTIONS)}
        {optionalHours('rtoHours', tr('Recovery time objective (h)'))}
        {optionalHours('rpoHours', tr('Recovery point objective (h)'))}
        {num('peakIngressMBps', tr('Peak event ingress (MB/s)'), 0, 1000)}
        {num('dailyBatchTB', tr('Daily batch volume (TB)'), 0, 1000)}
        {num('streamingLatencySeconds', tr('Streaming latency target (s)'), 0, 86400)}
      </div>
      </details>
    </section>
  );
}

function NextDecision({ evaluation }: { evaluation: Evaluation }) {
  const arch = useArchitectureStore((s) => s.arch);
  const scenario = getScenario(arch.scenarioId)!;
  const [level, setLevel] = useState(0);
  const order = { must: 0, should: 1, could: 2 } as const;
  const unmet = scenario.requirements
    .filter((r) => !evaluation.validation.requirements.find((x) => x.id === r.id)?.met)
    .sort((a, b) => order[a.priority] - order[b.priority]);
  const [index, setIndex] = useState(0);
  const req = unmet[Math.min(index, unmet.length - 1)];
  if (!req) {
    const gaps = enterpriseGaps(scenario, { graph: evaluation.graph, cost: evaluation.cost, arch });
    return (
      <div className="rounded-control border border-ok/40 bg-ok/5 p-3 text-[13px]" data-testid="scenario-complete">
        <p>{tr('All scenario requirements are met. Review the remaining findings and the cost estimate to refine the design.')}</p>
        {gaps.length > 0 && (
          <>
            <p className="mt-3 font-medium">{tr('In an enterprise solution')}</p>
            <p className="mt-1 text-soft">{tr('This brief leaves some things out on purpose. A production deployment for a larger organisation would also include the following, which your design does not have yet.')}</p>
            <ul className="mt-2 space-y-2" aria-label={tr('Enterprise notes')}>
              {gaps.map((g) => <li key={g.id}><b className="font-medium">{g.title}.</b> <span className="text-soft">{g.note}</span></li>)}
            </ul>
          </>
        )}
      </div>
    );
  }
  return (
    <div className="rounded-control border border-accent/50 bg-accent/10 p-3" data-testid="next-decision">
      <div className="flex items-center justify-between">
        <span className="flex items-center gap-1.5 font-sans tabular-nums text-[11px] font-semibold uppercase tracking-[0.06em] text-accent-fg"><Lightbulb size={13} />{tr(' Next decision · ')}{req.priority}</span>
        {unmet.length > 1 && <button className="text-[12px] text-muted hover:text-fg" onClick={() => { setIndex((index + 1) % unmet.length); setLevel(0); }}>{tr('Skip (')}{unmet.length - 1}{tr(' more)')}</button>}
      </div>
      <p className="mt-1.5 text-sm font-medium">{req.title}</p>
      <p className="mt-1 text-[13px] text-soft">{req.guidance}</p>
      {level >= 1 && req.exploreCategories.length > 0 && <p className="mt-2 text-[12.5px] text-soft">{tr('Explore: ')}{req.exploreCategories.map((c) => CATEGORY_LABELS[c]).join(', ')}.</p>}
      {level >= 2 && req.candidates.length > 0 && (
        <ul className="mt-2 space-y-1 text-[12.5px]">
          {req.candidates.map((c) => <li key={c.type}><b className="font-medium">{getComponent(c.type)?.shortName}</b> <span className="text-soft">— {c.note}</span></li>)}
        </ul>
      )}
      {level < 2 && (req.exploreCategories.length > 0 || req.candidates.length > 0) && (
        <Button variant="subtle" className="mt-2 -ml-2" onClick={() => setLevel(level + 1)}>{level === 0 ? tr('Show a hint') : tr('Show candidate services and trade-offs')}</Button>
      )}
    </div>
  );
}

export function BriefPanel({ evaluation }: { evaluation: Evaluation }) {
  const arch = useArchitectureStore((s) => s.arch);
  const scenario = getScenario(arch.scenarioId);
  return (
    <div className="space-y-5 p-4">
      {scenario ? (
        <>
          <section>
            <SectionLabel>{tr('Guided scenario')}</SectionLabel>
            <h2 className="text-base font-semibold">{scenario.title}</h2>
            <p className="mt-1 text-[13px] text-soft">{scenario.summary}</p>
            <div className="mt-2 flex flex-wrap gap-x-4 font-sans tabular-nums text-[11.5px] text-muted">
              <span>{tr(scenario.difficulty, 'difficulty')}</span>
              <span>{tr('budget ')}{formatUSD(scenario.budget.monthlyUSD)}{tr('/mo')}</span>
              <span>{plural(scenario.profile.requiredEnvironments, 'environment')}</span>
              <span>{scenario.requirements.length}{tr(' requirements')}</span>
            </div>
            <Link to={`/scenarios?id=${scenario.id}`} className="mt-2 inline-block text-[12.5px] text-primary">{tr('Read the full brief →')}</Link>
          </section>
          <NextDecision key={scenario.id} evaluation={evaluation} />
          <section>
            <SectionLabel>{tr('Key volumes')}</SectionLabel>
            <dl className="text-[12.5px]">{scenario.dataVolumes.map((d) => <div key={d.label} className="flex justify-between border-t border-line/60 py-1"><dt className="text-muted">{d.label}</dt><dd className="font-sans tabular-nums">{d.value}</dd></div>)}</dl>
          </section>
          <Environments />
        </>
      ) : (
        <>
          <section>
            <SectionLabel>{tr('Free architecture')}</SectionLabel>
            <p className="text-[13px] text-soft">{tr('No scenario is selected, so there is no brief or requirement check. Select a scenario in the toolbar to get guided hints and requirement checks.')}</p>
          </section>
          <Environments />
          <FreeProfile />
        </>
      )}
      <section className="rounded-control border border-dashed border-line p-3 text-[12px] text-muted">
        <b className="text-soft">{tr('AI assistant (planned).')}</b> {assistant.available ? '' : tr('Not available in this release. All feedback here comes from the deterministic rules engine.')}
      </section>
    </div>
  );
}
