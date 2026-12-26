import { ArrowRight, Calculator, Check, CircleCheck, CircleX, FileText, Lightbulb, Network, ShieldCheck } from 'lucide-react';
import { Link } from '../router';
import { CATEGORY_LABELS, CATEGORY_ORDER, COMPONENTS, componentsInCategory } from '../data/components';
import { SCENARIOS, SCENARIO_DIFFICULTIES } from '../data/scenarios';
import { ComponentIcon, ScoreRing } from '../components/ui';
import { SettingsButton } from '../components/ui/SettingsDialog';
import { formatUSD } from '../engine/requirements';
import { evaluateArchitecture } from '../engine/evaluate';
import { DIMENSIONS } from '../engine/scoring-engine';
import { referenceLakehouse } from '../data/samples/reference-lakehouse';
import { FEEDBACK_ISSUE_URL, LINKEDIN_URL } from '../data/feedback';
import { categoryColor } from '../theme';
import { useReveal } from '../utils/use-reveal';

const reference = evaluateArchitecture(referenceLakehouse());

/** Static, hand-laid preview of the reference design (decorative but accurate). Nodes use category colours. */
function PreviewDiagram() {
  const W = 150, H = 44;
  const src = categoryColor('sources'), sto = categoryColor('storage'), ana = categoryColor('analytics');
  const nodes = [
    { x: 20, y: 8, label: 'SharePoint', sub: 'planning Excel', c: src },
    { x: 20, y: 62, label: 'SQL Server', sub: 'on-prem ERP', c: src },
    { x: 20, y: 116, label: 'Salesforce', sub: 'CRM', c: src },
    { x: 20, y: 170, label: 'SAP S/4HANA', sub: 'BDC zero-copy share', c: src },
    { x: 200, y: 8, label: 'Data Factory', sub: 'daily copy', c: src },
    { x: 200, y: 89, label: 'Lakeflow Connect', sub: 'CDC over ExpressRoute', c: src },
    { x: 380, y: 89, label: 'ADLS Gen2 · Delta', sub: 'bronze → gold', c: sto },
    { x: 560, y: 35, label: 'SQL → Power BI', sub: 'gold star schema', c: ana },
    { x: 560, y: 143, label: 'Forecast API', sub: 'MLflow · Model Serving', c: ana },
  ];
  const links = [[0, 4], [1, 5], [2, 5], [4, 6], [5, 6], [3, 6], [6, 7], [6, 8]];
  const mid = (i: number, side: 'l' | 'r') => ({ x: nodes[i].x + (side === 'r' ? W : 0), y: nodes[i].y + H / 2 });
  return (
    <svg viewBox="0 0 730 270" className="w-full" role="img" aria-label="Example architecture: SharePoint, an on-prem SQL Server, Salesforce and SAP flowing through Data Factory, Lakeflow Connect and SAP data sharing into ADLS Gen2 with Delta Lake, served to Power BI through a SQL warehouse and to a forecast API, governed by Unity Catalog.">
      {links.map(([a, b]) => {
        const s = mid(a, 'r'), t = mid(b, 'l');
        const mx = (s.x + t.x) / 2;
        return <path key={`${a}-${b}`} d={`M${s.x},${s.y} C${mx},${s.y} ${mx},${t.y} ${t.x},${t.y}`} fill="none" style={{ stroke: 'var(--color-secondary)' }} strokeOpacity={0.75} strokeWidth={1.5} className="animate-flow" />;
      })}
      {nodes.map((n) => (
        <g key={n.label}>
          <rect x={n.x} y={n.y} width={W} height={H} rx={7} style={{ fill: 'var(--color-panel)', stroke: 'var(--color-line)' }} />
          <rect x={n.x} y={n.y} width={3} height={H} rx={1.5} style={{ fill: n.c }} />
          <text x={n.x + 14} y={n.y + 19} style={{ fill: 'var(--color-fg)' }} fontSize={12.5} fontWeight={500} fontFamily="var(--font-sans)">{n.label}</text>
          <text x={n.x + 14} y={n.y + 34} style={{ fill: 'var(--color-muted)' }} fontSize={10.5} fontFamily="var(--font-sans)">{n.sub}</text>
        </g>
      ))}
      <rect x={20} y={228} width={690} height={30} rx={7} style={{ fill: `color-mix(in srgb, ${categoryColor('governance')} 7%, transparent)`, stroke: categoryColor('governance') }} strokeOpacity={0.55} strokeDasharray="4 4" />
      <text x={34} y={247} style={{ fill: 'var(--color-soft)' }} fontSize={11} fontFamily="var(--font-sans)">Unity Catalog · Entra ID · Key Vault · VNet · Private Link · Firewall · ExpressRoute · Terraform</text>
    </svg>
  );
}

function SectionHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="reveal max-w-2xl">
      <h2 className="text-4xl font-bold tracking-[-0.03em] text-heading sm:text-[44px] sm:leading-[1.1]">{title}</h2>
      {children && <p className="mt-4 text-[17px] leading-relaxed text-soft">{children}</p>}
    </div>
  );
}

const services = COMPONENTS.filter((c) => c.vendor === 'azure' || c.vendor === 'databricks').length;
const sources = COMPONENTS.filter((c) => c.vendor === 'external').length;
const STATS: [string, string][] = [
  [String(services), 'Azure and Databricks services in the library'],
  [String(sources), 'source systems to start from'],
  [String(SCENARIOS.length), 'guided scenarios with a full business brief'],
  [String(DIMENSIONS.length), 'weighted dimensions in the score'],
];

export default function LandingPage() {
  useReveal();
  return (
    <main id="main">
      {/* Hero */}
      <section className="overflow-hidden">
        <div className="mx-auto grid max-w-6xl gap-14 px-6 pt-14 pb-20 lg:grid-cols-[1fr_1.1fr] lg:items-center lg:pt-16">
          <div className="animate-fade-in">
            <h1 className="text-5xl font-bold leading-[1.04] tracking-[-0.035em] text-heading sm:text-[64px]">
              Architecture <span className="text-accent-fg">Studio</span>
            </h1>
            <p className="mt-6 max-w-xl text-[19px] leading-relaxed text-soft">
              A browser-based tool for learning to design data platforms on Azure and Azure Databricks.
              Place services on a canvas, connect them, and the Studio checks the design against a set of rules, estimates its monthly cost and scores it.
            </p>
            <p className="mt-3 max-w-xl text-[19px] font-semibold leading-relaxed text-fg">Learn data architecture by designing it, with feedback on every change.</p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <Link to="/scenarios" className="btn-pill btn-pill-primary">Start a scenario <ArrowRight size={16} aria-hidden /></Link>
              <Link to="/studio?mode=free" className="btn-pill btn-pill-outline">Open a blank canvas</Link>
              <SettingsButton className="inline-flex items-center gap-2 rounded-control px-2 py-2 text-[15px] font-medium text-soft transition-colors duration-300 hover:text-primary" />
            </div>
          </div>

          <div className="relative animate-fade-in">
            <div className="pointer-events-none absolute -inset-x-10 -inset-y-12 -z-10 rounded-full border border-dashed border-line-strong/70" aria-hidden />
            <div className="rounded-card border border-line bg-panel p-5 shadow-float">
              <div className="mb-3 flex items-center justify-between gap-3 whitespace-nowrap font-sans tabular-nums text-[11px] text-muted">
                <span className="font-medium uppercase tracking-[0.08em]">Reference design</span>
                <span className="font-semibold text-primary sm:hidden">{formatUSD(reference.cost.total)}/month, estimated</span>
              </div>
              <PreviewDiagram />
              <Link to="/studio?sample=reference" className="mt-2 inline-flex items-center gap-1 text-[13px] font-medium text-primary hover:text-primary-hover">Open this reference design in the Studio <ArrowRight size={13} aria-hidden /></Link>
            </div>
            <div className="animate-drift absolute -top-7 -left-4 hidden items-center gap-3 rounded-card border border-line bg-panel py-2.5 pr-4 pl-2.5 shadow-float sm:flex">
              <ScoreRing score={reference.score.overall} size={44} />
              <div className="text-[12px] leading-tight"><div className="font-semibold text-fg">Score {reference.score.overall}/100</div><div className="text-muted">across {DIMENSIONS.length} dimensions</div></div>
            </div>
            <div className="animate-drift absolute -top-9 -right-4 hidden rounded-card border border-primary/40 bg-panel px-4 py-3 shadow-float sm:block" style={{ animationDelay: '-1.5s' }} data-testid="hero-cost">
              <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted">Estimated monthly cost</div>
              <div className="mt-0.5 font-sans text-[28px] font-bold leading-tight tracking-[-0.02em] text-primary tabular-nums">{formatUSD(reference.cost.total)}</div>
              <div className="text-[11.5px] text-soft">All environments · illustrative list prices</div>
            </div>
            <div className="animate-drift absolute -right-3 -bottom-8 hidden rounded-card border border-line bg-panel px-4 py-3 shadow-float sm:block" style={{ animationDelay: '-3s' }}>
              <div className="text-[12px] font-semibold text-fg">Validation</div>
              <div className="mt-1 flex items-center gap-3 font-sans tabular-nums text-[12px] text-soft">
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-err" aria-hidden />{reference.validation.counts.error} errors</span>
                <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-warn" aria-hidden />{reference.validation.counts.warning} warnings</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Figures, in columns split by thin dividers */}
      <section className="border-y border-line bg-panel">
        <div className="mx-auto grid max-w-6xl grid-cols-2 px-6 lg:grid-cols-4">
          {STATS.map(([v, label], i) => (
            <div key={label} className={`reveal reveal-delay-${Math.min(i, 3)} px-2 py-7 sm:px-8 ${i > 0 ? 'lg:border-l lg:border-line' : ''} ${i % 2 ? 'border-l border-line lg:border-l' : ''} ${i > 1 ? 'border-t border-line lg:border-t-0' : ''}`}>
              <div className="font-sans text-5xl font-bold tracking-[-0.03em] text-primary tabular-nums">{v}</div>
              <div className="mt-2 max-w-[14rem] text-[14px] leading-snug text-soft">{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-16">
          <SectionHead title="How it works">You can work through a guided scenario or start from a blank canvas. In both cases the design is evaluated again after every change.</SectionHead>
          <div className="mt-10 grid gap-y-10 md:grid-cols-4">
            {([
              [FileText, 'Brief', 'A scenario describes the existing estate, data volumes, constraints, monthly budget and success criteria. In free mode you describe the workload yourself.'],
              [Network, 'Design', 'Drag Azure and Databricks services onto the canvas, connect data, orchestration and governance flows, and configure each service.'],
              [ShieldCheck, 'Validate', 'A rules engine checks layering, dependencies, security, environments and CI/CD, and explains each finding it raises.'],
              [Calculator, 'Cost and score', 'An illustrative monthly cost and a scorecard update with each change, so you can compare one design option against another.'],
            ] as const).map(([Icon, t, d], i) => (
              <div key={t} className={`reveal reveal-delay-${i} md:px-7 ${i > 0 ? 'md:border-l md:border-line' : 'md:pl-0'}`}>
                <span className="grid h-10 w-10 place-items-center rounded-control border border-line bg-raised text-secondary" aria-hidden><Icon size={19} /></span>
                <h3 className="mt-4 text-[22px] font-bold tracking-[-0.02em] text-heading">{t}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-soft">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Validation findings: tinted band */}
      <section className="px-4 sm:px-6">
        <div className="reveal mx-auto grid max-w-6xl gap-12 rounded-band border border-line bg-raised px-6 py-14 sm:px-12 lg:grid-cols-[1fr_1.25fr] lg:items-center">
          <div>
            <h2 className="text-4xl font-bold tracking-[-0.03em] text-heading sm:text-[44px] sm:leading-[1.1]">Validation findings</h2>
            <p className="mt-4 text-[17px] leading-relaxed text-soft">Each finding states what is wrong, why it matters, which requirement it affects and how to fix it. The inspector also documents every service: what it does, when to use it, when it adds complexity you don’t need, and the alternatives in Azure and Databricks.</p>
          </div>
          <div className="space-y-3 text-[14px]">
            {[
              { icon: <CircleX size={15} className="text-err" />, edge: 'var(--color-err)', title: 'Production workloads without governance', body: 'Databricks processes data but nothing controls who can access which tables. Add Unity Catalog and grant to Entra ID groups.' },
              { icon: <Lightbulb size={15} className="text-rec" />, edge: 'var(--color-rec)', title: 'Long retention in the Hot tier', body: 'Seven years of history sit in the Hot tier. The finding estimates what lifecycle tiering would save, using the illustrative price table.' },
              { icon: <CircleCheck size={15} className="text-ok" />, edge: 'var(--color-ok)', title: 'Data path: Event Hubs → Structured Streaming → ADLS Gen2', body: '' },
            ].map((f) => (
              <div key={f.title} className="rounded-card border border-line bg-panel p-4 shadow-card" style={{ borderLeft: `3px solid ${f.edge}` }}>
                <div className="flex items-center gap-2 font-medium text-fg">{f.icon}{f.title}</div>
                {f.body && <p className="mt-1.5 pl-[23px] text-soft">{f.body}</p>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Scenarios */}
      <section>
        <div className="mx-auto max-w-6xl px-6 py-16">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <SectionHead title="Scenarios">Each scenario is a business brief with requirements, constraints and a budget, at an Easy, Medium or Hard level. The validator checks your design against its requirements.</SectionHead>
            <Link to="/scenarios" className="btn-pill btn-pill-outline reveal">All scenarios <ArrowRight size={16} aria-hidden /></Link>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {SCENARIO_DIFFICULTIES.map((d) => SCENARIOS.find((s) => s.difficulty === d)!).map((s, i) => (
              <Link key={s.id} to={`/scenarios?id=${s.id}`} className={`reveal reveal-delay-${i} group flex flex-col rounded-card border border-line bg-panel p-6 shadow-card transition-[transform,border-color,box-shadow] duration-500 ease-out-expo hover:-translate-y-1 hover:border-line-strong hover:shadow-float`}>
                <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-secondary">{s.industry} · {s.difficulty}</div>
                <h3 className="mt-3 text-xl font-bold tracking-[-0.02em] text-heading">{s.title}</h3>
                <p className="mt-2 flex-1 text-[15px] leading-relaxed text-soft">{s.summary}</p>
                <div className="mt-5 flex items-center justify-between border-t border-line pt-4 font-sans tabular-nums text-[12.5px] text-muted">
                  <span>{s.requirements.length} requirements · {formatUSD(s.budget.monthlyUSD)}/mo</span>
                  <ArrowRight size={15} className="text-primary transition-transform duration-500 ease-out-expo group-hover:translate-x-1" aria-hidden />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Supported services */}
      <section className="border-t border-line bg-panel">
        <div className="mx-auto max-w-6xl px-6 py-16">
          <SectionHead title="Supported services">
            The component library contains Azure and Databricks services, plus source systems and Terraform for infrastructure as code. Each category has its own colour on the canvas.
            Services are listed under their current names, with the former name where it changed. Other clouds and third-party CI tools are out of scope, and delivery is modelled with Azure DevOps.
          </SectionHead>
          <div className="mt-10 grid gap-x-8 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORY_ORDER.map((cat) => (
              <div key={cat} className="reveal">
                <div className="mb-3 flex items-center gap-2 border-b border-line pb-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">
                  <span className="h-2 w-2 rounded-full" style={{ background: categoryColor(cat) }} aria-hidden />
                  {CATEGORY_LABELS[cat]}
                </div>
                <ul className="flex flex-wrap gap-1.5 text-[13px] text-fg">
                  {componentsInCategory(cat).filter((c) => c.category === cat).map((c) => (
                    <li key={c.type} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ink px-2.5 py-1"><ComponentIcon def={c} size={13} /> {c.shortName}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Feedback: navy band */}
      <section className="px-4 py-16 sm:px-6">
        <div className="reveal mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-8 rounded-band bg-band px-8 py-12 text-on-band sm:px-14">
          <div className="max-w-2xl">
            <p className="text-[13px] font-semibold uppercase tracking-[0.08em] text-band-soft">Version 1</p>
            <h2 className="mt-3 text-3xl font-bold tracking-[-0.03em] sm:text-4xl">Feedback</h2>
            <p className="mt-3 text-[16px] leading-relaxed text-band-soft">
              The rules are based on how I review Azure and Databricks platforms, and other teams will have run into problems I haven’t.
              If a service is missing, a rule is too strict, a cost looks wrong or you’d like another scenario, please open an issue or send me a message.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={FEEDBACK_ISSUE_URL} target="_blank" rel="noopener" className="btn-pill btn-pill-band">Open a feedback issue ↗</a>
            <a href={LINKEDIN_URL} target="_blank" rel="noopener" className="btn-pill btn-pill-band-outline">Message me on LinkedIn ↗</a>
          </div>
        </div>
      </section>

      {/* About */}
      <section className="border-t border-line">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-16 md:grid-cols-[1fr_1.3fr]">
          <div className="reveal">
            <p className="eyebrow">About</p>
            <h2 className="mt-3 text-4xl font-bold tracking-[-0.03em] text-heading">Matias Bertuzzi</h2>
            <p className="mt-2 text-[17px] text-soft">Data Engineer at SunnyData · Buenos Aires</p>
          </div>
          <div className="reveal border-l-2 border-secondary pl-6 text-[16px] leading-relaxed text-soft">
            <p>I build data platforms on Databricks and Azure: lakehouses, Synapse-to-Databricks migrations and AI workflows on governed data.</p>
            <ul className="mt-4 space-y-2 text-fg">
              {['Databricks Certified Data Engineer Professional', 'Azure Solutions Architect Expert', 'DevOps Engineer Expert'].map((c) => (
                <li key={c} className="flex items-start gap-2.5"><Check size={17} className="mt-0.5 shrink-0 text-secondary" aria-hidden />{c}</li>
              ))}
            </ul>
            <p className="mt-4">The validation rules in the Studio are based on the questions I ask when I review a client’s architecture.</p>
            <Link to="/about" className="mt-6 inline-flex items-center gap-1.5 font-medium text-primary hover:text-primary-hover">Experience, certifications &amp; contact <ArrowRight size={15} aria-hidden /></Link>
          </div>
        </div>
      </section>
    </main>
  );
}
