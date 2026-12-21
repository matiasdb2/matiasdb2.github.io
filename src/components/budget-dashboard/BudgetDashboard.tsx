import { useState } from 'react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CATEGORY_LABELS } from '../../data/components';
import { ILLUSTRATIVE_PRICES, PRICING_DISCLAIMER, type PriceKey } from '../../data/pricing/illustrative-prices';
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
              <div className="sticky top-0 bg-raised px-2 py-1 font-sans tabular-nums text-[10.5px] uppercase text-muted">{g}</div>
              {(Object.entries(ILLUSTRATIVE_PRICES) as [PriceKey, (typeof ILLUSTRATIVE_PRICES)[PriceKey]][]).filter(([, p]) => p.group === g).map(([key, p]) => {
                const v = a.priceOverrides[key];
                return (
                  <label key={key} className="flex items-center justify-between gap-2 border-t border-line/50 px-2 py-1 text-[12px]">
                    <span className={v !== undefined ? 'text-primary' : 'text-soft'} title={p.unit}>{p.label}<span className="block text-[10.5px] text-muted">{p.unit}</span></span>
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
                <td className="py-1.5 text-right font-sans tabular-nums text-muted">{c.includedElsewhere ? 'incl.' : formatUSD(c.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <Assumptions />
      <section>
        <SectionLabel>What the estimate assumes</SectionLabel>
        <ul className="list-disc space-y-1 pl-4 text-[12px] text-muted">{cost.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
      </section>
    </div>
  );
}
