import { useRef, useState } from 'react';
import { Award, BriefcaseBusiness, Layers } from 'lucide-react';
import { useReveal } from '../utils/use-reveal';

/** Profile page — content preserved from the original portfolio site. */
const JOBS = [
  {
    when: 'Sep 2026 — now', title: 'Data Engineer', org: 'SunnyData', client: null,
    groups: [
      { h: 'Customer-support modernization · agentic workflow · Freshdesk', items: [
        'Contributing to a customer-support modernization project that uses the Databricks platform to introduce an agentic workflow into the client’s Freshdesk support process.',
        'Developing within a Databricks-native architecture using Unity Catalog, Databricks Asset Bundles, AI Search indexes, Unity Gateway, and Databricks Apps.',
        'Supporting custom-model and retrieval-based capabilities designed to help support representatives retrieve relevant knowledge, streamline ticket handling, and automate repetitive work.',
        'Working across governed data and AI components, with deployment and version-control practices supported by Automation Bundles and Git-based workflows.',
      ] },
      { h: 'Synapse → Databricks migration · Dynamics 365 F&O · Synapse Link (400 tables, 100 views)', items: [
        'Helping drive architectural decisions for moving an existing Azure Synapse workload to Databricks.',
        'Developing the migration of 400 tables and 100 views fed by a Synapse Link that loads Finance & Operations data from Dynamics 365.',
      ] },
    ],
  },
  {
    when: 'Mar 2026 — Aug 2026', title: 'Lead Data Engineer / SME', org: 'Pi Data Strategy & Consulting', client: 'Raízen Argentina',
    groups: [{ h: null, items: [
      'Designed and built an automated documentation MVP using Azure Data Factory and Azure Databricks on top of an existing data platform.',
      'Metadata correlation logic in Databricks to group pipelines and notebooks into process-level workflows.',
      'Integration with Azure AI Foundry to generate technical documentation via API calls.',
      'Published process-oriented documentation to the Azure DevOps Wiki.',
      'Architecture built on existing Azure services, with room for future RAG/AI integration.',
    ] }],
  },
  {
    when: 'Sep 2024 — Mar 2026', title: 'Azure Data Engineer', org: 'Pi Data Strategy & Consulting', client: 'Raízen Argentina',
    groups: [{ h: null, items: [
      'ELT/ETL design, development and maintenance with Apache Spark on Databricks.',
      'Data warehousing on Azure Synapse (SQL Data Warehouse).',
      'REST APIs in Flask for data integration.',
      'Containerized applications with Docker.',
      'Version control and collaboration through Git and Azure DevOps.',
    ] }],
  },
  {
    when: 'Nov 2022 — Sep 2024', title: 'Data Engineer', org: 'NTT DATA Europe & Latam', client: 'Pan American Energy',
    groups: [{ h: null, items: [
      'Data pipelines in Azure Data Factory for orchestration and workflow automation.',
      'Processing and upload of seismic files to Azure Cloud Storage.',
      'Azure Functions in C# and Python for inventory management on Azure SQL Database.',
      'Log Analytics integration for application logging and troubleshooting.',
      'Version control with Git and Bitbucket.',
    ] }],
  },
];

const CERTS = [
  ['DB-PRO', 'Databricks Certified Data Engineer Professional', 'Databricks'],
  ['AZ-305', 'Azure Solutions Architect Expert', 'Microsoft'],
  ['AZ-400', 'DevOps Engineer Expert', 'Microsoft'],
  ['DP-203', 'Azure Data Engineer Associate', 'Microsoft'],
  ['AZ-204', 'Azure Developer Associate', 'Microsoft'],
  ['AZ-104', 'Azure Administrator Associate', 'Microsoft'],
  ['PL-300', 'Power BI Data Analyst Associate', 'Microsoft'],
  ['DP-900', 'Azure Data Fundamentals', 'Microsoft'],
  ['AZ-900', 'Azure Fundamentals', 'Microsoft'],
  ['CLF-C02', 'AWS Certified Cloud Practitioner', 'AWS'],
];

const STACK = [
  ['Databricks', 'Unity Catalog, Asset Bundles, Databricks Apps, AI Search, Unity Gateway, Delta Lake, Workflows'],
  ['Processing', 'Apache Spark / PySpark, ELT & ETL, lakehouse modelling'],
  ['Azure', 'Synapse, Synapse Link, Data Factory, Functions, DevOps, AI Foundry'],
  ['Sources', 'Dynamics 365 F&O, Azure SQL, Freshdesk, file-based ingestion'],
  ['AI', 'Agentic workflows, retrieval (RAG), LLM-generated documentation'],
  ['Languages', 'Python, SQL, C#, Bash'],
  ['Engineering', 'Git, Docker, Flask, REST APIs, CI/CD, Power BI, Log Analytics'],
  ['Also', 'Pre-sales architecture, technical leadership, professional English'],
];

const CONTACT = [
  ['mailto:matiasdbertuzzi@gmail.com', 'matiasdbertuzzi@gmail.com', 'email'],
  ['https://www.linkedin.com/in/matiasdb', 'linkedin.com/in/matiasdb', 'linkedin'],
  ['https://github.com/matiasdb2', 'github.com/matiasdb2', 'github'],
  ['tel:+5491123913513', '+54 11 2391 3513', 'phone'],
];

function Experience() {
  return (
    <div className="space-y-10">
      {JOBS.map((j) => (
        <article key={j.when} className="grid gap-2 md:grid-cols-[170px_1fr]">
          <div className="font-sans tabular-nums text-xs text-muted">{j.when}</div>
          <div>
            <h3 className="text-lg font-semibold text-heading">{j.title} <span className="font-normal text-muted">· {j.org}</span></h3>
            {j.client && <p className="font-sans tabular-nums text-xs text-muted">Client: {j.client}</p>}
            {j.groups.map((g, i) => (
              <div key={i} className="mt-3">
                {g.h && <h4 className="mb-1.5 text-sm font-medium text-fg">{g.h}</h4>}
                <ul className="list-disc space-y-1 pl-5 text-sm text-soft marker:text-muted">{g.items.map((it) => <li key={it}>{it}</li>)}</ul>
              </div>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

function Certifications() {
  return (
    <table className="w-full text-sm">
      <tbody>
        {CERTS.map(([code, name, who], i) => (
          <tr key={code} className="border-t border-line last:border-b">
            <td className={`w-24 py-2.5 font-sans tabular-nums text-xs ${i === 0 ? 'text-primary' : 'text-muted'}`}>{code}</td>
            <td className={i === 0 ? 'font-medium' : ''}>{name}</td>
            <td className="hidden text-right font-sans tabular-nums text-xs text-muted sm:table-cell">{who}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Technologies() {
  return (
    <dl className="text-sm">
      {STACK.map(([k, v]) => (
        <div key={k} className="grid gap-1 border-t border-line py-3 last:border-b sm:grid-cols-[180px_1fr]">
          <dt className="font-sans tabular-nums text-xs text-muted">{k}</dt><dd className="text-soft">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const TABS = [
  { id: 'experience', label: 'Experience', icon: BriefcaseBusiness, body: Experience },
  { id: 'certifications', label: 'Certifications', icon: Award, body: Certifications },
  { id: 'technologies', label: 'Technologies', icon: Layers, body: Technologies },
] as const;

/** Experience, certifications and technologies as tabs, so the page stays short. Arrow keys move between tabs. */
function ProfileTabs() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const select = (i: number) => { const n = (i + TABS.length) % TABS.length; setActive(n); refs.current[n]?.focus(); };
  return (
    <section className="reveal border-t border-line py-12" aria-label="Profile">
      <div role="tablist" aria-label="Profile" className="flex gap-1 overflow-x-auto border-b border-line"
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') select(active + 1);
          else if (e.key === 'ArrowLeft') select(active - 1);
          else if (e.key === 'Home') select(0);
          else if (e.key === 'End') select(TABS.length - 1);
          else return;
          e.preventDefault();
        }}>
        {TABS.map((t, i) => (
          <button key={t.id} ref={(el) => { refs.current[i] = el; }} role="tab" id={`tab-${t.id}`} aria-selected={active === i} aria-controls={`panel-${t.id}`} tabIndex={active === i ? 0 : -1}
            onClick={() => setActive(i)}
            className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-[15px] font-medium transition-colors duration-200 ${active === i ? 'border-primary text-heading' : 'border-transparent text-muted hover:text-fg'}`}>
            <t.icon size={16} aria-hidden /> {t.label}
          </button>
        ))}
      </div>
      {TABS.map((t, i) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={active !== i} tabIndex={0} className="pt-8 focus-visible:outline-none">
          <h2 className="sr-only">{t.label}</h2>
          <t.body />
        </div>
      ))}
    </section>
  );
}

export default function AboutPage() {
  useReveal();
  return (
    <main id="main" className="mx-auto max-w-6xl px-6">
      <section className="animate-fade-in pt-14 pb-12">
        <p className="eyebrow">Matias Bertuzzi · SunnyData · Buenos Aires, Argentina</p>
        <h1 className="mt-4 max-w-3xl text-5xl font-bold leading-[1.05] tracking-[-0.035em] text-heading sm:text-[60px]">Data Engineer working with Azure and Databricks</h1>
        <div className="mt-8 grid gap-10 md:grid-cols-[1.4fr_1fr]">
          <div className="space-y-4 text-[18px] leading-relaxed text-soft">
            <p className="text-fg">I’m a Data Engineer at SunnyData with 4+ years building cloud data platforms for enterprise clients, mostly in oil &amp; gas and energy.</p>
            <p>Right now I split my time between an agentic customer-support workflow built natively on Databricks, and the architecture and development of a Synapse-to-Databricks migration covering 400 tables and 100 views of Dynamics 365 F&amp;O data.</p>
            <p>Before that I led an automated documentation platform at Raízen, tying ADF, Databricks and AI-generated docs into the DevOps Wiki. I also work on pre-sales architecture, where the job is to turn a loosely defined data problem into a design that both the engineering team and the business can approve.</p>
          </div>
          <ul className="self-start divide-y divide-line rounded-card border border-line bg-panel px-5 text-sm shadow-card">
            <li className="flex justify-between py-3.5"><span>Data engineering since 2022</span><span className="font-sans font-semibold tabular-nums text-primary">4+ yrs</span></li>
            <li className="flex justify-between py-3.5"><span>Microsoft certifications</span><span className="font-sans font-semibold tabular-nums text-primary">8</span></li>
            <li className="flex justify-between py-3.5"><span>Databricks Data Engineer</span><span className="font-sans font-semibold tabular-nums text-primary">Professional</span></li>
          </ul>
        </div>
      </section>

      <ProfileTabs />

      <section className="reveal border-t border-line py-12">
        <h2 className="mb-6 text-4xl font-bold tracking-[-0.03em] text-heading">Contact</h2>
        <p className="mb-4 font-sans tabular-nums text-xs text-muted">Available for data architecture work and pre-sales collaboration.</p>
        <ul>
          {CONTACT.map(([href, label, kind]) => (
            <li key={href} className="border-t border-line last:border-b">
              <a href={href} {...(href.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {})} className="flex justify-between gap-4 py-4 text-xl transition-colors duration-500 ease-out-expo hover:text-primary">
                <span className="break-all">{label}</span><span className="shrink-0 self-center font-sans tabular-nums text-xs text-muted">{kind} ↗</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
