import { useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CATEGORY_LABELS } from '../../data/components';
import { ILLUSTRATIVE_PRICES, PRICE_SOURCES, PRICING_DISCLAIMER, type PriceKey } from '../../data/pricing/illustrative-prices';
import { DOCS } from '../../data/docs';
import type { CostFamily } from '../../types';
import { formatUSD } from '../../engine/requirements';
import type { Evaluation } from '../../engine/evaluate';
import { useArchitectureStore } from '../../store/architecture-store';
import { Button, SectionLabel } from '../ui';
import { CATEGORY_GROUP, usePalette } from '../../theme';


function Assumptions() {
  const a = useArchitectureStore((s) => s.arch.assumptions);
  const set = useArchitectureStore.getState().setAssumptions;
  const [open, setOpen] = useState(false);
  const groups = Array.from(new Set(Object.values(ILLUSTRATIVE_PRICES).map((p) => p.group)));
  const overrides = Object.keys(a.priceOverrides).length;
  const num = (label: string, value: number, onChange: (n: number) => void, step: number, min: number, max: number) => (
    <label className="flex items-center justify-between gap-3 py-1 text-[13px] text-soft">
      {label}
      <input type="number" value={value} step={step} min={min} max={max} onChange={(e) => { const n = Number(e.target.value); if (Number.isFinite(n) && n >= min && n <= max) onChange(n); }} className="w-24 rounded border border-line bg-ink px-2 py-1 text-right font-sans tabular-nums text-[12px]" />
    </label>
  );
  return (
    <section>
      <SectionLabel>Assumptions</SectionLabel>
      {num('Non-prod size (% of prod)', Math.round(a.nonProdFactor * 100), (n) => set({ nonProdFactor: n / 100 }), 5, 0, 100)}
      {num('Region price factor', a.regionFactor, (n) => set({ regionFactor: n }), 0.05, 0.5, 2)}
      {num('Hours per month', a.hoursPerMonth, (n) => set({ hoursPerMonth: n }), 1, 600, 744)}
      <button className="mt-2 text-[12.5px] text-primary" onClick={() => setOpen(!open)} aria-expanded={open}>
        {open ? 'Hide' : 'Edit'} unit prices{overrides ? ` (${overrides} overridden)` : ''}
      </button>
      {open && (
        <div className="mt-2 max-h-80 overflow-y-auto rounded border border-line">
          {groups.map((g) => (
            <div key={g}>
              <div className="sticky top-0 bg-raised px-2 py-1">
                <div className="font-sans tabular-nums text-[10.5px] uppercase text-muted">{g}</div>
                <div className="flex flex-wrap gap-x-2 text-[10.5px]">
                  {PRICE_SOURCES[g].map((src) => <a key={src.url} href={src.url} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">{src.label} ↗</a>)}
                </div>
              </div>
              {(Object.entries(ILLUSTRATIVE_PRICES) as [PriceKey, (typeof ILLUSTRATIVE_PRICES)[PriceKey]][]).filter(([, p]) => p.group === g).map(([key, p]) => {
                const v = a.priceOverrides[key];
                return (
                  <label key={key} className="flex items-center justify-between gap-2 border-t border-line/50 px-2 py-1 text-[12px]">
                    <span className={v !== undefined ? 'text-primary' : 'text-soft'} title={p.unit}>
                      {p.label}
                      <span className="block text-[10.5px] text-muted">
                        {p.unit}
                        {v !== undefined ? <> · <b className="font-medium text-primary">your override</b> (list {p.value})</> : 'verified' in p ? ` · checked ${p.verified}` : ' · not yet checked against the source'}
                      </span>
                    </span>
                    <input type="number" min={0} step="any" value={v ?? p.value} aria-label={p.label}
                      onChange={(e) => { const n = Number(e.target.value); if (!Number.isFinite(n) || n < 0) return; const next = { ...a.priceOverrides }; if (n === p.value) delete next[key]; else next[key] = n; set({ priceOverrides: next }); }}
                      className="w-20 rounded border border-line bg-ink px-1.5 py-0.5 text-right font-sans tabular-nums" />
                  </label>
                );
              })}
            </div>
          ))}
          {overrides > 0 && <div className="p-2"><Button variant="subtle" onClick={() => set({ priceOverrides: {} })}>Reset all prices</Button></div>}
        </div>
      )}
    </section>
  );
}

const FAMILY_LABEL: Record<CostFamily, string> = {
  azure: 'Azure infrastructure',
  databricks: 'Databricks (DBUs, serverless, Apps)',
  ai: 'AI model usage',
};

/** Spend controls do different jobs; none of the first three stops spending. */
const SPEND_CONTROLS: { what: string; does: string; doc: { label: string; url: string } }[] = [
  { what: 'Tags and serverless usage policies (Public Preview)', does: 'Attribute usage to a team or project in billing records. They do not limit spending.', doc: DOCS.usagePolicies },
  { what: 'Azure budgets and cost alerts', does: 'Notify, and can call an action group, when spending crosses a threshold. Resources keep running.', doc: DOCS.azureBudgets },
  { what: 'Databricks budgets and billing system tables', does: 'Show consumption against a target and send alerts. Only Unity Gateway budgets can block usage, and only approximately.', doc: DOCS.databricksBudgets },
  { what: 'Compute policies, autoscaling limits, rate limits', does: 'Constrain how much each workload can consume, for example a maximum cluster size or DBUs per hour. These are the controls that limit spend.', doc: DOCS.computePolicies },
];

const OFTEN_MISSED = [
  'Data egress and cross-region transfer (not modelled here).',
  'Log ingestion and long log retention in Azure Monitor.',
  'Storage redundancy (GRS copies everything to a second region) and long retention in the Hot tier.',
  'AI tokens: retrieved context makes every prompt larger, and spend grows with each request.',
  'Always-on services: gateways, firewalls, endpoints and apps bill every hour, used or not.',
];

const range = (low: number, high: number) => `${formatUSD(low)} – ${formatUSD(high)}`;

export function BudgetDashboard({ evaluation }: { evaluation: Evaluation }) {
  const palette = usePalette();
  const { cost } = evaluation;
  const util = cost.utilization;
  const data = cost.byCategory.filter((c) => c.total > 0).map((c) => ({ name: CATEGORY_LABELS[c.category], value: Math.round(c.total), fill: palette.cat[CATEGORY_GROUP[c.category]] }));
  const components = [...cost.components].sort((a, b) => b.total - a.total);
  return (
    <div className="space-y-5 p-4" aria-label="Cost estimate">
      <p className="rounded border border-warn/30 bg-warn/5 p-2 text-[11.5px] text-warn">{PRICING_DISCLAIMER}</p>
      <section className="grid grid-cols-2 gap-2">
        <div className="col-span-2 rounded-control border border-line bg-ink p-3">
          <div className="font-sans tabular-nums text-[11px] uppercase text-muted">Estimated monthly total</div>
          <div className="font-sans tabular-nums text-2xl" data-testid="cost-total">{formatUSD(cost.total)}{cost.incomplete.length > 0 && <span className="ml-1 align-middle text-[12px] text-warn">+ not estimated</span>}</div>
          {Math.round(cost.high) > Math.round(cost.low) && (
            <div className="text-[12.5px] text-soft" data-testid="cost-range">Range {range(cost.low, cost.high)}{cost.incomplete.length > 0 ? ', plus what is not estimated' : ''}</div>
          )}
          <div className="text-[12px] text-muted">production {formatUSD(cost.production)} · non-production {formatUSD(cost.nonProduction)}</div>
          {cost.incomplete.length > 0 && (
            <div className="mt-2 rounded border border-warn/30 bg-warn/5 p-2 text-[12px] text-soft" data-testid="cost-incomplete">
              <b className="font-medium text-warn">Estimate incomplete.</b> These components are missing a usage input, so the total understates the real cost:
              <ul className="mt-1 list-disc pl-4">{cost.incomplete.map((i) => <li key={i}>{i}</li>)}</ul>
            </div>
          )}
        </div>
        {cost.budget !== null && util !== null && (
          <>
            <div className="rounded-control border border-line bg-ink p-3"><div className="font-sans tabular-nums text-[11px] uppercase text-muted">Budget used</div><div className={`font-sans tabular-nums text-lg ${util > 1 ? 'text-err' : util > 0.9 ? 'text-warn' : 'text-ok'}`}>{Math.round(util * 100)}%</div></div>
            <div className="rounded-control border border-line bg-ink p-3"><div className="font-sans tabular-nums text-[11px] uppercase text-muted">{cost.remaining! >= 0 ? 'Remaining' : 'Over budget'}</div><div className="font-sans tabular-nums text-lg">{formatUSD(Math.abs(cost.remaining!))}</div></div>
            <div className="col-span-2 h-2 overflow-hidden rounded bg-line" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(util * 100)} aria-label="Budget utilisation">
              <div className={`h-full ${util > 1 ? 'bg-err' : util > 0.9 ? 'bg-warn' : 'bg-primary'}`} style={{ width: `${Math.min(100, util * 100)}%` }} />
            </div>
          </>
        )}
      </section>
      {cost.topDrivers.length > 0 && (
        <section>
          <SectionLabel>Largest cost drivers</SectionLabel>
          <ol className="space-y-1 text-[13px]">{cost.topDrivers.map((d, i) => <li key={d.nodeId} className="flex justify-between"><span>{i + 1}. {d.name}</span><span className="font-sans tabular-nums">{formatUSD(d.total)} · {Math.round((d.total / cost.total) * 100)}%</span></li>)}</ol>
        </section>
      )}
      {cost.total > 0 && (
        <section aria-label="By who bills">
          <SectionLabel>By who bills</SectionLabel>
          <ul className="space-y-1.5 text-[12.5px]">
            {(Object.keys(FAMILY_LABEL) as CostFamily[]).map((f) => {
              const v = cost.byFamily[f];
              return (
                <li key={f}>
                  <div className="flex justify-between"><span className="text-soft">{FAMILY_LABEL[f]}</span><span className="font-sans tabular-nums">{formatUSD(v)}</span></div>
                  <div className="mt-0.5 h-1.5 overflow-hidden rounded bg-line"><div className="h-full bg-primary" style={{ width: `${(v / cost.total) * 100}%` }} /></div>
                </li>
              );
            })}
          </ul>
          <p className="mt-1.5 text-[11.5px] text-muted">The VMs behind classic Databricks compute are Azure charges; the DBUs on top of them are Databricks charges.</p>
        </section>
      )}
      {data.length > 0 && (
        <section>
          <SectionLabel>By category</SectionLabel>
          <div style={{ height: data.length * 26 + 16 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} layout="vertical" margin={{ left: 4, right: 12 }}>
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="name" width={110} interval={0} tick={{ fill: palette.soft, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip cursor={{ fill: palette.raised }} contentStyle={{ background: palette.panel, border: `1px solid ${palette.line}`, color: palette.fg, fontSize: 12 }} formatter={(v) => formatUSD(Number(v))} />
                <Bar dataKey="value" radius={[0, 3, 3, 0]} isAnimationActive={false}>{data.map((d) => <Cell key={d.name} fill={d.fill} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
      <section>
        <SectionLabel>By component</SectionLabel>
        <table className="w-full text-[12.5px]">
          <tbody>
            {components.map((c) => (
              <tr key={c.nodeId} className="border-t border-line/60">
                <td className="py-1.5"><button className="text-left hover:text-primary" onClick={() => useArchitectureStore.getState().select(c.nodeId)}>{c.name}</button></td>
                <td className="py-1.5 text-right font-sans tabular-nums text-muted">
                  {c.includedElsewhere ? 'incl.' : formatUSD(c.total)}
                  {!c.includedElsewhere && Math.round(c.high) > Math.round(c.low) && <span className="block text-[10.5px]">{range(c.low, c.high)}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <SectionLabel>Controlling spend</SectionLabel>
        <ul className="space-y-2 text-[12px]">
          {SPEND_CONTROLS.map((c) => (
            <li key={c.what}>
              <span className="font-medium text-fg">{c.what}.</span> <span className="text-soft">{c.does}</span>{' '}
              <a href={c.doc.url} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">Docs ↗</a>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <SectionLabel>Often missed costs</SectionLabel>
        <ul className="list-disc space-y-1 pl-4 text-[12px] text-soft">{OFTEN_MISSED.map((m) => <li key={m}>{m}</li>)}</ul>
      </section>
      <Assumptions />
      <section>
        <SectionLabel>What the estimate assumes</SectionLabel>
        <ul className="list-disc space-y-1 pl-4 text-[12px] text-muted">{cost.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
      </section>
    </div>
  );
}
