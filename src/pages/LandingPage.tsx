import { ArrowRight, CircleCheck, Lightbulb, CircleX } from 'lucide-react';
import { Link } from '../router';
import { CATEGORY_LABELS, CATEGORY_ORDER, componentsInCategory } from '../data/components';
import { SCENARIOS } from '../data/scenarios';
import { ComponentIcon } from '../components/ui';
import { formatUSD } from '../engine/requirements';
import { evaluateArchitecture } from '../engine/evaluate';
import { referenceLakehouse } from '../data/samples/reference-lakehouse';
import { FEEDBACK_ISSUE_URL, LINKEDIN_URL } from '../data/feedback';

const reference = evaluateArchitecture(referenceLakehouse());

/** Static, hand-laid preview of the reference design (decorative but accurate). */
function PreviewDiagram() {
  const W = 150, H = 44;
  const nodes = [
    { x: 20, y: 8, label: 'SharePoint', sub: 'planning Excel', c: 'var(--color-muted)' },
    { x: 20, y: 62, label: 'SQL Server', sub: 'on-prem ERP', c: 'var(--color-muted)' },
    { x: 20, y: 116, label: 'Salesforce', sub: 'CRM', c: 'var(--color-muted)' },
    { x: 20, y: 170, label: 'SAP S/4HANA', sub: 'BDC zero-copy share', c: 'var(--color-muted)' },
    { x: 200, y: 8, label: 'Data Factory', sub: 'daily copy', c: 'var(--color-azure)' },
    { x: 200, y: 89, label: 'Lakeflow Connect', sub: 'CDC over ExpressRoute', c: 'var(--color-databricks)' },
    { x: 380, y: 89, label: 'ADLS Gen2 · Delta', sub: 'bronze → gold', c: 'var(--color-azure)' },
    { x: 560, y: 35, label: 'SQL → Power BI', sub: 'gold star schema', c: 'var(--color-databricks)' },
    { x: 560, y: 143, label: 'Forecast API', sub: 'MLflow · Model Serving', c: 'var(--color-databricks)' },
  ];
  const links = [[0, 4], [1, 5], [2, 5], [4, 6], [5, 6], [3, 6], [6, 7], [6, 8]];
  const mid = (i: number, side: 'l' | 'r') => ({ x: nodes[i].x + (side === 'r' ? W : 0), y: nodes[i].y + H / 2 });
  return (
    <svg viewBox="0 0 730 270" className="w-full" role="img" aria-label="Example architecture: SharePoint, an on-prem SQL Server, Salesforce and SAP flowing through Data Factory, Lakeflow Connect and SAP data sharing into ADLS Gen2 with Delta Lake, served to Power BI through a SQL warehouse and to a forecast API, governed by Unity Catalog.">
      {links.map(([a, b]) => {
        const s = mid(a, 'r'), t = mid(b, 'l');
        const mx = (s.x + t.x) / 2;
        return <path key={`${a}-${b}`} d={`M${s.x},${s.y} C${mx},${s.y} ${mx},${t.y} ${t.x},${t.y}`} fill="none" style={{ stroke: 'var(--color-accent)' }} strokeOpacity={0.7} strokeWidth={1.5} className="animate-flow" />;
      })}
      {nodes.map((n) => (
        <g key={n.label}>
          <rect x={n.x} y={n.y} width={W} height={H} rx={7} style={{ fill: 'var(--color-panel)', stroke: 'var(--color-line)' }} />
          <rect x={n.x} y={n.y} width={3} height={H} rx={1.5} style={{ fill: n.c }} />
          <text x={n.x + 14} y={n.y + 19} style={{ fill: 'var(--color-fg)' }} fontSize={12.5} fontFamily="var(--font-sans)">{n.label}</text>
          <text x={n.x + 14} y={n.y + 34} style={{ fill: 'var(--color-muted)' }} fontSize={10.5} fontFamily="var(--font-sans)">{n.sub}</text>
        </g>
      ))}
      <rect x={20} y={228} width={690} height={30} rx={7} fill="none" style={{ stroke: 'var(--color-databricks)' }} strokeOpacity={0.5} strokeDasharray="4 4" />
      <text x={34} y={247} style={{ fill: 'var(--color-soft)' }} fontSize={11} fontFamily="var(--font-sans)">Unity Catalog · Entra ID · Key Vault · Private Link · Azure Monitor · DevOps · Terraform</text>
    </svg>
  );
}

export default function LandingPage() {
  return (
    <main id="main">
      <section className="grid-bg border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <p className="mb-5 font-sans tabular-nums text-xs uppercase tracking-wider text-muted">Azure · Azure Databricks · Data architecture</p>
            <h1 className="font-semibold tracking-[-0.03em] text-5xl leading-[1.05] sm:text-6xl">
              Architecture Studio
            </h1>
            <p className="mt-6 max-w-xl text-lg text-soft">
              A browser-based tool for building and reviewing data architectures on Azure and Azure Databricks.
              You place services on a canvas and connect them, and the Studio checks the design against a set of rules, estimates its monthly cost and scores it.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/scenarios" className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2.5 font-medium text-accent-ink">Start a scenario <ArrowRight size={16} /></Link>
              <Link to="/studio?mode=free" className="rounded-md border border-line px-4 py-2.5 hover:border-soft">Open a blank canvas</Link>
            </div>
          </div>
          <div className="rounded-xl border border-line bg-panel/80 p-4 shadow-2xl shadow-black/40">
            <div className="mb-3 flex items-center justify-between gap-3 whitespace-nowrap font-sans tabular-nums text-[11px] text-muted">
              <span>reference design · live</span>
              <span>{reference.validation.counts.error} errors · {reference.score.overall}/100 · {formatUSD(reference.cost.total)}/mo est.</span>
            </div>
            <PreviewDiagram />
            <Link to="/studio?sample=reference" className="mt-2 inline-block font-sans tabular-nums text-xs text-accent">Open this reference design in the Studio →</Link>
          </div>
        </div>
      </section>

      <section className="border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <p className="font-sans tabular-nums text-xs text-muted">01</p>
          <h2 className="mt-2 font-semibold tracking-[-0.03em] text-4xl">How it works</h2>
          <p className="mt-3 max-w-2xl text-soft">You can work through a guided scenario or start from a blank canvas. In both cases the design is evaluated again after every change.</p>
          <div className="mt-10 grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-4">
            {[
              ['Brief', 'A scenario describes the existing estate, data volumes, constraints, monthly budget and success criteria. In free mode you describe the workload yourself.'],
              ['Design', 'Drag Azure and Databricks services onto the canvas, connect data, orchestration and governance flows, and configure each service.'],
              ['Validate', 'A rules engine checks layering, dependencies, security, environments and CI/CD, and explains each finding it raises.'],
              ['Cost and score', 'An illustrative monthly cost and a scorecard update with each change, so you can compare one design option against another.'],
            ].map(([t, d]) => (
              <div key={t} className="bg-panel p-6">
                <div className="font-sans tabular-nums text-xs text-accent">{t}</div>
                <p className="mt-3 text-sm text-soft">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-ink">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 lg:grid-cols-[1fr_1.3fr]">
          <div>
            <p className="font-sans tabular-nums text-xs text-muted">02</p>
            <h2 className="mt-2 font-semibold tracking-[-0.03em] text-4xl">Validation findings</h2>
            <p className="mt-4 text-soft">Each finding states what is wrong, why it matters, which requirement it affects and how to fix it. The inspector also documents every service: what it does, when to use it, when it adds complexity you don’t need, and the alternatives in Azure and Databricks.</p>
          </div>
          <div className="space-y-3 font-sans tabular-nums text-[13px]">
            <div className="rounded-lg border border-err/30 bg-err/5 p-4"><CircleX size={14} className="mr-2 inline text-err" />Production workloads without governance<p className="mt-1 font-sans text-sm text-soft">Databricks processes data but nothing controls who can access which tables. Add Unity Catalog and grant to Entra ID groups.</p></div>
            <div className="rounded-lg border border-rec/30 bg-rec/5 p-4"><Lightbulb size={14} className="mr-2 inline text-rec" />Long retention in the Hot tier<p className="mt-1 font-sans text-sm text-soft">Seven years of history sit in the Hot tier. The finding estimates what lifecycle tiering would save, using the illustrative price table.</p></div>
            <div className="rounded-lg border border-ok/30 bg-ok/5 p-4"><CircleCheck size={14} className="mr-2 inline text-ok" />Data path: Event Hubs → Structured Streaming → ADLS Gen2</div>
          </div>
        </div>
      </section>

      <section className="border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <p className="font-sans tabular-nums text-xs text-muted">03</p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-semibold tracking-[-0.03em] text-4xl">Scenarios</h2>
            <Link to="/scenarios" className="text-sm text-accent">All scenarios →</Link>
          </div>
          <p className="mt-3 max-w-2xl text-soft">Each scenario is a business brief with requirements, constraints and a budget. The validator checks your design against its requirements.</p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {SCENARIOS.map((s) => (
              <Link key={s.id} to={`/scenarios?id=${s.id}`} className="group rounded-lg border border-line bg-panel p-5 hover:border-soft">
                <div className="font-sans tabular-nums text-[11px] uppercase text-muted">{s.industry} · {s.difficulty}</div>
                <h3 className="mt-2 text-lg font-medium group-hover:text-accent">{s.title}</h3>
                <p className="mt-2 text-sm text-soft">{s.summary}</p>
                <div className="mt-4 font-sans tabular-nums text-xs text-muted">{s.requirements.length} requirements · budget {formatUSD(s.budget.monthlyUSD)}/mo</div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-line">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <p className="font-sans tabular-nums text-xs text-muted">04</p>
          <h2 className="mt-2 font-semibold tracking-[-0.03em] text-4xl">Supported services</h2>
          <p className="mt-3 max-w-2xl text-soft">
            The component library contains <span className="text-azure">■ Azure</span> and <span className="text-databricks">■ Databricks</span> services, plus source systems and Terraform for infrastructure as code.
            Services are listed under their current names, with the former name where it changed. Other clouds and third-party CI tools are out of scope, and delivery is modelled with Azure DevOps.
          </p>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORY_ORDER.map((cat) => (
              <div key={cat}>
                <div className="mb-2 font-sans tabular-nums text-xs uppercase text-muted">{CATEGORY_LABELS[cat]}</div>
                <ul className="space-y-1.5 text-sm">
                  {componentsInCategory(cat).filter((c) => c.category === cat).map((c) => (
                    <li key={c.type} className="flex items-center gap-2"><ComponentIcon def={c} size={14} /> {c.shortName}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-6 px-5 py-16 md:grid-cols-[1.2fr_1fr] md:items-center">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-accent">Version 1</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em]">Feedback</h2>
            <p className="mt-3 max-w-xl text-soft">
              The rules are based on how I review Azure and Databricks platforms, and other teams will have run into problems I haven’t.
              If a service is missing, a rule is too strict, a cost looks wrong or you’d like another scenario, please open an issue or send me a message.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end">
            <a href={FEEDBACK_ISSUE_URL} target="_blank" rel="noopener" className="rounded-md bg-accent px-4 py-2.5 font-medium text-accent-ink">Open a feedback issue ↗</a>
            <a href={LINKEDIN_URL} target="_blank" rel="noopener" className="rounded-md border border-line px-4 py-2.5 hover:border-soft">Message me on LinkedIn ↗</a>
          </div>
        </div>
      </section>

      <section>
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:grid-cols-[1fr_1.4fr]">
          <div>
            <p className="font-sans tabular-nums text-xs text-muted">05 · About</p>
            <h2 className="mt-2 font-semibold tracking-[-0.03em] text-4xl">Matias Bertuzzi</h2>
            <p className="mt-1 text-soft">Data Engineer at SunnyData · Buenos Aires</p>
          </div>
          <div className="text-soft">
            <p>I build data platforms on Databricks and Azure: lakehouses, Synapse-to-Databricks migrations and AI workflows on governed data. Databricks Certified Data Engineer Professional; Azure Solutions Architect Expert and DevOps Engineer Expert.</p>
            <p className="mt-3">The validation rules in the Studio are based on the questions I ask when I review a client’s architecture.</p>
            <Link to="/about" className="mt-5 inline-block text-accent">Experience, certifications &amp; contact →</Link>
          </div>
        </div>
      </section>
    </main>
  );
}
