import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Link, navigate, useLocation } from '../router';
import { SCENARIOS, getScenario } from '../data/scenarios';
import { formatUSD } from '../engine/requirements';
import { useArchitectureStore } from '../store/architecture-store';
import type { Scenario } from '../types';
import { useReveal } from '../utils/use-reveal';

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="mb-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-secondary">{title}</h3>
      <ul className="list-disc space-y-1 pl-5 text-sm text-soft marker:text-muted">{items.map((i) => <li key={i}>{i}</li>)}</ul>
    </div>
  );
}

function startScenario(s: Scenario) {
  useArchitectureStore.getState().newArchitecture('guided', s.id);
  navigate(`/studio?scenario=${s.id}`);
}

function Detail({ s }: { s: Scenario }) {
  return (
    <main id="main" className="mx-auto max-w-6xl px-6 py-16">
      <Link to="/scenarios" className="inline-flex items-center gap-1 text-sm text-soft transition-colors duration-300 hover:text-primary"><ArrowLeft size={14} /> All scenarios</Link>
      <div className="mt-6 flex flex-wrap items-start justify-between gap-6">
        <div>
          <p className="eyebrow">{s.industry} · {s.difficulty}</p>
          <h1 className="mt-3 text-5xl font-bold leading-[1.08] tracking-[-0.035em] text-heading">{s.title}</h1>
          <p className="mt-4 max-w-2xl text-[18px] leading-relaxed text-soft">{s.context}</p>
        </div>
        <div className="rounded-card border border-line bg-panel p-5 text-sm shadow-card">
          <div className="font-sans tabular-nums text-xs text-muted">Monthly budget (illustrative)</div>
          <div className="mt-1 font-sans tabular-nums text-2xl">{formatUSD(s.budget.monthlyUSD)}</div>
          <p className="mt-1 max-w-56 text-xs text-muted">{s.budget.note}</p>
          <button onClick={() => startScenario(s)} className="btn-pill btn-pill-primary mt-5 w-full justify-center">
            Start guided design <ArrowRight size={15} />
          </button>
        </div>
      </div>
      <div className="mt-14 grid gap-10 md:grid-cols-2">
        <List title="Existing infrastructure" items={s.existingInfrastructure} />
        <List title="Business objectives" items={s.objectives} />
        <List title="Functional requirements" items={s.functionalRequirements} />
        <List title="Non-functional requirements" items={s.nonFunctionalRequirements} />
        <List title="Constraints" items={s.constraints} />
        <List title="Expected workloads" items={s.workloads} />
        <div>
          <h3 className="mb-3 text-[12px] font-semibold uppercase tracking-[0.08em] text-secondary">Data volumes</h3>
          <dl className="divide-y divide-line rounded-card border border-line bg-panel text-sm">
            {s.dataVolumes.map((d) => <div key={d.label} className="flex justify-between gap-4 px-3 py-2"><dt className="text-soft">{d.label}</dt><dd className="font-sans tabular-nums">{d.value}</dd></div>)}
          </dl>
        </div>
        <List title="Security & governance" items={s.securityGovernance} />
        <List title="Success criteria" items={s.successCriteria} />
      </div>
      <h2 className="mt-16 text-3xl font-bold tracking-[-0.03em] text-heading">Assessed requirements</h2>
      <p className="mt-1 text-sm text-muted">The validator checks each of these against your design.</p>
      <ul className="mt-5 divide-y divide-line rounded-card border border-line bg-panel">
        {s.requirements.map((r) => (
          <li key={r.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3 text-sm">
            <span className={`w-14 font-sans tabular-nums text-[11px] uppercase ${r.priority === 'must' ? 'text-err' : r.priority === 'should' ? 'text-warn' : 'text-muted'}`}>{r.priority}</span>
            <span className="font-medium">{r.title}</span>
            <span className="text-soft">{r.description}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}

export default function ScenariosPage() {
  const { search } = useLocation();
  useReveal([search.get('id')]);
  const selected = getScenario(search.get('id'));
  if (selected) return <Detail s={selected} />;
  return (
    <main id="main" className="mx-auto max-w-6xl px-6 py-20">
      <p className="eyebrow">Guided practice</p>
      <h1 className="mt-3 text-5xl font-bold tracking-[-0.035em] text-heading sm:text-[60px]">Scenarios</h1>
      <p className="mt-4 max-w-2xl text-[18px] leading-relaxed text-soft">Each scenario is a business brief with requirements, constraints and a monthly budget. Read the brief, then design an architecture that meets it in the Studio.</p>
      <div className="mt-12 grid gap-5 md:grid-cols-2">
        {SCENARIOS.map((s) => (
          <article key={s.id} className="reveal flex flex-col rounded-card border border-line bg-panel p-7 shadow-card transition-[border-color,box-shadow] duration-500 ease-out-expo hover:border-line-strong hover:shadow-float">
            <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-secondary">{s.industry} · {s.difficulty}</p>
            <h2 className="mt-3 text-2xl font-bold tracking-[-0.02em] text-heading">{s.title}</h2>
            <p className="mt-2 flex-1 text-[15px] leading-relaxed text-soft">{s.summary}</p>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 font-sans tabular-nums text-xs text-muted">
              <span>{s.requirements.filter((r) => r.priority === 'must').length} must-haves</span>
              <span>budget {formatUSD(s.budget.monthlyUSD)}/mo</span>
              <span>{s.profile.requiredEnvironments} environments</span>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to={`/scenarios?id=${s.id}`} className="btn-pill btn-pill-outline !px-5 !py-2 !text-sm">Read the brief</Link>
              <button onClick={() => startScenario(s)} className="btn-pill btn-pill-primary !px-5 !py-2 !text-sm">Start designing <ArrowRight size={14} aria-hidden /></button>
            </div>
          </article>
        ))}
        <article className="reveal flex flex-col rounded-card border border-dashed border-line-strong p-7">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Open-ended</p>
          <h2 className="mt-3 text-2xl font-bold tracking-[-0.02em] text-heading">Free architecture</h2>
          <p className="mt-2 flex-1 text-[15px] leading-relaxed text-soft">Start from an empty canvas and describe the workload in the Brief tab (streaming, sensitive data, environments and so on). The validator adjusts its rules to that description.</p>
          <div className="mt-6">
            <button onClick={() => { useArchitectureStore.getState().newArchitecture('free'); navigate('/studio?mode=free'); }} className="btn-pill btn-pill-outline !px-5 !py-2 !text-sm">Open a blank canvas</button>
          </div>
        </article>
      </div>
    </main>
  );
}
