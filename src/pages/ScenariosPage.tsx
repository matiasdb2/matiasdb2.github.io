import { useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react';
import { Link, navigate, useLocation } from '../router';
import { SCENARIOS, SCENARIO_DIFFICULTIES, getScenario } from '../data/scenarios';
import { formatUSD } from '../engine/requirements';
import { useArchitectureStore } from '../store/architecture-store';
import type { Scenario, ScenarioDifficulty } from '../types';
import { useReveal } from '../utils/use-reveal';
import { plural, tr } from '../i18n/site';

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="mb-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-secondary">{title}</h3>
      <ul className="list-disc space-y-1 pl-5 text-sm text-soft marker:text-muted">{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </div>
  );
}

const BOUNDARY_LABEL = { stays: tr('Stays on-premises'), 'may-cross': tr('May leave'), unknown: tr('Not decided') } as const;

const TIER_TEXT: Record<ScenarioDifficulty, string> = {
  Easy: tr('One or two sources, a lakehouse and Power BI. No networking, streaming or sensitive data: the focus is the ELT path itself and sizing it to a small budget.'),
  Medium: tr('Several sources, separate environments, data quality, monitoring and some streaming or on-premises ingestion.'),
  Hard: tr('Regulated or business-critical platforms that need private networking, strict access control, auditability and recovery plans.'),
};

function ScenarioCard({ s }: { s: Scenario }) {
  return (
    <article className="reveal flex flex-col rounded-card border border-line bg-panel p-6 shadow-card transition-[border-color,box-shadow] duration-500 ease-out-expo hover:border-line-strong hover:shadow-float">
      <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-secondary">{s.industry} · {tr(s.difficulty, 'difficulty')}</p>
      <h3 className="mt-2 text-xl font-bold tracking-[-0.02em] text-heading">{s.title}</h3>
      <p className="mt-2 flex-1 text-[15px] leading-relaxed text-soft">{s.summary}</p>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-sans tabular-nums text-xs text-muted">
        <span>{s.requirements.filter((r) => r.priority === 'must').length}{tr(' must-haves')}</span>
        <span>{tr('budget ')}{formatUSD(s.budget.monthlyUSD)}{tr('/mo')}</span>
        <span>{plural(s.profile.requiredEnvironments, 'environment')}</span>
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link to={`/scenarios?id=${s.id}`} className="btn-pill btn-pill-outline !px-5 !py-2 !text-sm">{tr('Read the brief')}</Link>
        <button onClick={() => startScenario(s)} className="btn-pill btn-pill-primary !px-5 !py-2 !text-sm">{tr('Start designing ')}<ArrowRight size={14} aria-hidden /></button>
      </div>
    </article>
  );
}

function startScenario(s: Scenario) {
  useArchitectureStore.getState().newArchitecture('guided', s.id);
  navigate(`/studio?scenario=${s.id}`);
}

function Detail({ s }: { s: Scenario }) {
  return (
    <main id="main" className="mx-auto max-w-6xl px-6 py-12">
      <Link to="/scenarios" className="inline-flex items-center gap-1 text-sm text-soft transition-colors duration-300 hover:text-primary"><ArrowLeft size={14} />{tr(' All scenarios')}</Link>
      <div className="mt-6 flex flex-wrap items-start justify-between gap-6">
        <div>
          <p className="eyebrow">{s.industry} · {tr(s.difficulty, 'difficulty')}</p>
          <h1 className="mt-3 text-5xl font-bold leading-[1.08] tracking-[-0.035em] text-heading">{s.title}</h1>
          <p className="mt-4 max-w-2xl text-[18px] leading-relaxed text-soft">{s.context}</p>
        </div>
        <div className="rounded-card border border-line bg-panel p-5 text-sm shadow-card">
          <div className="font-sans tabular-nums text-xs text-muted">{tr('Monthly budget (illustrative)')}</div>
          <div className="mt-1 font-sans tabular-nums text-2xl">{formatUSD(s.budget.monthlyUSD)}</div>
          <p className="mt-1 max-w-56 text-xs text-muted">{s.budget.note}</p>
          <button onClick={() => startScenario(s)} className="btn-pill btn-pill-primary mt-5 w-full justify-center">{tr('Start guided design ')}<ArrowRight size={15} />
          </button>
        </div>
      </div>
      <div className="mt-12 grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
        <List title={tr('Existing infrastructure')} items={s.existingInfrastructure} />
        <List title={tr('Business objectives')} items={s.objectives} />
        <List title={tr('Functional requirements')} items={s.functionalRequirements} />
        <List title={tr('Non-functional requirements')} items={s.nonFunctionalRequirements} />
        <List title={tr('Constraints')} items={s.constraints} />
        <List title={tr('Expected workloads')} items={s.workloads} />
        <div>
          <h3 className="mb-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-secondary">{tr('Data volumes')}</h3>
          <dl className="divide-y divide-line rounded-card border border-line bg-panel text-sm">
            {s.dataVolumes.map((d) => <div key={d.label} className="flex justify-between gap-4 px-3 py-2"><dt className="text-soft">{d.label}</dt><dd className="font-sans tabular-nums">{d.value}</dd></div>)}
          </dl>
        </div>
        <List title={tr('Security & governance')} items={s.securityGovernance} />
        <List title={tr('Success criteria')} items={s.successCriteria} />
      </div>
      {s.dataBoundary && (
        <>
          <h2 className="mt-12 text-3xl font-bold tracking-[-0.03em] text-heading">{tr('What may leave the datacentre')}</h2>
          <p className="mt-1 text-sm text-muted">{tr('The brief, by kind of data. Where it says “not decided”, design so the answer can go either way.')}</p>
          <table className="mt-5 w-full overflow-hidden rounded-card border border-line bg-panel text-left text-sm" data-testid="data-boundary">
            <thead className="text-[11px] uppercase tracking-[0.08em] text-secondary"><tr><th className="px-4 py-2 font-semibold">{tr('Data')}</th><th className="px-4 py-2 font-semibold">{tr('Rule')}</th><th className="px-4 py-2 font-semibold">{tr('Detail')}</th></tr></thead>
            <tbody className="divide-y divide-line">
              {s.dataBoundary.map((b) => (
                <tr key={b.data} className="align-baseline">
                  <td className="px-4 py-3 font-medium">{b.data}</td>
                  <td className={`whitespace-nowrap px-4 py-3 font-sans text-[12px] ${b.status === 'stays' ? 'text-err' : b.status === 'unknown' ? 'text-warn' : 'text-ok'}`}>{BOUNDARY_LABEL[b.status]}</td>
                  <td className="px-4 py-3 text-soft">{b.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <h2 className="mt-12 text-3xl font-bold tracking-[-0.03em] text-heading">{tr('Assessed requirements')}</h2>
      <p className="mt-1 text-sm text-muted">{tr('The validator checks each of these against your design.')}</p>
      <ul className="mt-5 divide-y divide-line rounded-card border border-line bg-panel">
        {s.requirements.map((r) => (
          <li key={r.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 text-sm">
            <span className={`w-14 font-sans tabular-nums text-[11px] uppercase ${r.priority === 'must' ? 'text-err' : r.priority === 'should' ? 'text-warn' : 'text-muted'}`}>{tr(r.priority)}</span>
            <span className="font-medium">{r.title}</span>
            <span className="text-soft">{r.description}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}

/** Difficulty levels as collapsible sections: the first one starts open, to keep the page short. */
function TierList({ tiers }: { tiers: readonly ScenarioDifficulty[] }) {
  const [open, setOpen] = useState<ReadonlySet<ScenarioDifficulty>>(() => new Set(tiers.slice(0, 1)));
  const allOpen = tiers.every((d) => open.has(d));
  const toggle = (d: ScenarioDifficulty) => setOpen((o) => { const n = new Set(o); if (n.has(d)) n.delete(d); else n.add(d); return n; });
  return (
    <>
      {tiers.length > 1 && (
        <div className="mt-6 flex justify-end">
          <button onClick={() => setOpen(allOpen ? new Set() : new Set(tiers))} className="text-[13px] font-medium text-primary hover:text-primary-hover">
            {allOpen ? tr('Collapse all levels') : tr('Expand all levels')}
          </button>
        </div>
      )}
      <div className={`${tiers.length > 1 ? 'mt-2' : 'mt-8'} divide-y divide-line border-y border-line`}>
        {tiers.map((d) => {
          const list = SCENARIOS.filter((s) => s.difficulty === d);
          const isOpen = open.has(d);
          return (
            <section key={d} aria-labelledby={`tier-${d}`} className="py-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h2 id={`tier-${d}`} className="text-3xl font-bold tracking-[-0.03em] text-heading">
                  <button onClick={() => toggle(d)} aria-expanded={isOpen} aria-controls={`tier-list-${d}`} className="flex items-center gap-2 hover:text-primary">
                    <ChevronDown size={22} aria-hidden className={`transition-transform duration-200 ${isOpen ? '' : '-rotate-90'}`} />{tr(d, 'difficulty')}
                  </button>
                </h2>
                <span className="font-sans text-[13px] text-muted tabular-nums">{list.length}{tr(' scenarios')}</span>
              </div>
              <p className="mt-1 max-w-2xl pl-[30px] text-sm text-muted">{TIER_TEXT[d]}</p>
              <div id={`tier-list-${d}`} hidden={!isOpen} className="mt-5 grid gap-5 md:grid-cols-2">
                {list.map((s) => <ScenarioCard key={s.id} s={s} />)}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}

export default function ScenariosPage() {
  const { search } = useLocation();
  useReveal([search.get('id'), search.get('level')]);
  const selected = getScenario(search.get('id'));
  if (selected) return <Detail s={selected} />;
  const level = SCENARIO_DIFFICULTIES.find((d) => d.toLowerCase() === search.get('level'));
  const tiers = level ? [level] : SCENARIO_DIFFICULTIES;
  return (
    <main id="main" className="mx-auto max-w-6xl px-6 py-14">
      <p className="eyebrow">{tr('Guided practice')}</p>
      <h1 className="mt-3 text-5xl font-bold tracking-[-0.035em] text-heading sm:text-[60px]">{tr('Scenarios')}</h1>
      <p className="mt-4 max-w-2xl text-[18px] leading-relaxed text-soft">{tr('Each scenario is a business brief with requirements, constraints and a monthly budget. Start with the Easy ones and work up: each level adds the platform concerns the previous one left out. Read the brief, then design an architecture that meets it in the Studio.')}</p>
      <div className="mt-8 flex flex-wrap gap-2" role="group" aria-label={tr('Filter by difficulty')}>
        {(['All', ...SCENARIO_DIFFICULTIES] as const).map((d) => {
          const on = (level ?? 'All') === d;
          return (
            <Link key={d} to={d === 'All' ? '/scenarios' : `/scenarios?level=${d.toLowerCase()}`} aria-current={on ? 'true' : undefined}
              className={`btn-pill !px-4 !py-1.5 !text-sm ${on ? 'btn-pill-primary' : 'btn-pill-outline'}`}>{d === 'All' ? tr('All') : tr(d, 'difficulty')}</Link>
          );
        })}
      </div>
      <TierList key={level ?? 'all'} tiers={tiers} />
      <div className="mt-10 grid gap-5 md:grid-cols-2">
        <article className="reveal flex flex-col rounded-card border border-dashed border-line-strong p-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">{tr('Open-ended')}</p>
          <h2 className="mt-3 text-2xl font-bold tracking-[-0.02em] text-heading">{tr('Free architecture')}</h2>
          <p className="mt-2 flex-1 text-[15px] leading-relaxed text-soft">{tr('Start from an empty canvas and describe the workload in the Brief tab (streaming, sensitive data, environments and so on). The validator adjusts its rules to that description.')}</p>
          <div className="mt-6">
            <button onClick={() => { useArchitectureStore.getState().newArchitecture('free'); navigate('/studio?mode=free'); }} className="btn-pill btn-pill-outline !px-5 !py-2 !text-sm">{tr('Open a blank canvas')}</button>
          </div>
        </article>
      </div>
    </main>
  );
}
