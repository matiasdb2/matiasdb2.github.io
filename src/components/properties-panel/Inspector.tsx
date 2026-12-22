import { useState } from 'react';
import { Az104Connection, Az104Toggle, useAz104Lens } from '../ui/Az104';
import { az104ForComponent } from '../../data/az104';
import { ArrowLeftRight, Trash } from 'lucide-react';
import type { ComponentDefinition, PropertyDefinition, PropertyValue } from '../../types';
import { getComponent } from '../../data/components';
import { evaluateCondition, resolveProps } from '../../engine/conditions';
import { nodeLabel } from '../../engine/architecture';
import { formatUSD } from '../../engine/requirements';
import type { Evaluation } from '../../engine/evaluate';
import { useArchitectureStore } from '../../store/architecture-store';
import { Button, CategoryBadge, ComponentIcon, SEVERITY_STYLE, SectionLabel, VendorBadge } from '../ui';

const EFFECT_LABEL = { cost: '$', validation: '✓', score: '★' } as const;

function PropertyField({ def, value, onChange }: { def: PropertyDefinition; value: PropertyValue | undefined; onChange: (v: PropertyValue | undefined) => void }) {
  const id = `prop-${def.key}`;
  const label = (
    <label htmlFor={id} className="flex items-center gap-1.5 text-[13px] text-soft">
      {def.label}
      {def.affects?.map((a) => <span key={a} title={`Affects ${a}`} className="font-sans tabular-nums text-[10px] text-muted">{EFFECT_LABEL[a]}</span>)}
    </label>
  );
  const help = def.help && <p className="mt-1 text-[11.5px] leading-snug text-muted">{def.help}</p>;
  if (def.type === 'boolean') {
    return (
      <div className="py-2">
        <div className="flex items-center justify-between gap-3">
          {label}
          <input id={id} type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[var(--color-primary)]" />
        </div>
        {help}
      </div>
    );
  }
  if (def.type === 'select') {
    return (
      <div className="py-2">
        {label}
        <select id={id} value={String(value)} onChange={(e) => onChange(e.target.value)} className="mt-1 w-full rounded-control border border-line bg-ink px-2 py-1.5 text-[13px]">
          {def.options.map((o) => <option key={o.value} value={o.value}>{o.label}{o.hint ? ` — ${o.hint}` : ''}</option>)}
        </select>
        {help}
      </div>
    );
  }
  if (def.optional && value === undefined) {
    return (
      <div className="py-2">
        {label}
        <div className="mt-1 flex items-center justify-between gap-2 rounded-control border border-dashed border-line px-2 py-1.5 text-[13px]">
          <span className="text-muted">Not set: shown as a decision to make</span>
          <button type="button" onClick={() => onChange(def.default)} className="text-[12px] text-primary underline underline-offset-2 hover:text-primary-hover">Set a value</button>
        </div>
        {help}
      </div>
    );
  }
  return (
    <div className="py-2">
      {label}
      <div className="mt-1 flex items-center gap-2">
        <input
          id={id}
          type="number"
          value={Number(value)}
          min={def.min}
          max={def.max}
          step={def.step}
          onChange={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n)) onChange(Math.min(def.max ?? Infinity, Math.max(def.min ?? -Infinity, n)));
          }}
          className="w-full rounded-control border border-line bg-ink px-2 py-1.5 font-sans tabular-nums text-[13px]"
        />
        {def.unit && <span className="shrink-0 font-sans tabular-nums text-[11px] text-muted">{def.unit}</span>}
        {def.optional && <button type="button" onClick={() => onChange(undefined)} className="shrink-0 text-[11.5px] text-muted underline underline-offset-2 hover:text-fg" aria-label={`Clear ${def.label}`}>Clear</button>}
      </div>
      {help}
    </div>
  );
}

function Az104Lens({ type }: { type: string }) {
  const [on] = useAz104Lens();
  const note = on ? az104ForComponent(type) : undefined;
  return (
    <div className="space-y-2">
      <Az104Toggle />
      {note ? <Az104Connection note={note} /> : on && <p className="text-[12px] text-muted">The AZ-104 study guide does not cover this service.</p>}
    </div>
  );
}

function LearnSection({ def }: { def: ComponentDefinition }) {
  const l = def.learn;
  const block = (title: string, body: React.ReactNode) => (
    <div className="mb-3"><h4 className="mb-1 text-[12px] font-semibold text-fg">{title}</h4><div className="text-[13px] leading-relaxed text-soft">{body}</div></div>
  );
  const list = (items: string[]) => <ul className="list-disc space-y-0.5 pl-4 marker:text-muted">{items.map((i) => <li key={i}>{i}</li>)}</ul>;
  // Learning notes carry the amber accent (used sparingly, for learning content only).
  return (
    <div className="border-l-2 border-accent/70 pl-3">
      {block('What it does', l.what)}
      {block('Why it is in a data platform', l.why)}
      {block('Use it when', list(l.whenToUse))}
      {block('Avoid it when', list(l.whenNotToUse))}
      {block('Alternatives in Azure / Databricks', <ul className="space-y-1">{l.alternatives.map((a) => <li key={a.name}><b className="font-medium text-fg">{a.name}</b> — {a.note}</li>)}</ul>)}
      {block('Trade-offs', list(l.tradeoffs))}
      {block('Cost impact', l.costImpact)}
      {block('Security & governance', l.securityImpact)}
      {block('Integrates with', list(l.integrations))}
      {block('Limitations', list(def.limitations))}
      {block('Best practices', list(def.bestPractices))}
    </div>
  );
}

export function Inspector({ evaluation }: { evaluation: Evaluation }) {
  const arch = useArchitectureStore((s) => s.arch);
  const nodeId = useArchitectureStore((s) => s.selectedNodeId);
  const edgeId = useArchitectureStore((s) => s.selectedEdgeId);
  const store = useArchitectureStore.getState;
  const [tab, setTab] = useState<'configure' | 'learn'>('configure');

  const edge = evaluation.graph.edges.find((e) => e.edge.id === edgeId);
  if (edge) {
    return (
      <div className="p-4">
        <SectionLabel>Connection</SectionLabel>
        <p className="text-sm"><b>{edge.source.label}</b> → <b>{edge.target.label}</b></p>
        <dl className="mt-3 space-y-1 text-[13px]">
          <div className="flex justify-between"><dt className="text-muted">Kind</dt><dd className="font-sans tabular-nums">{edge.kind}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Label</dt><dd>{edge.label}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Valid</dt><dd className={edge.valid ? 'text-ok' : 'text-err'}>{edge.valid ? 'yes' : 'no'}</dd></div>
        </dl>
        {edge.note && <p className="mt-3 rounded border border-line bg-ink p-2 text-[13px] text-soft">{edge.note}</p>}
        <p className="mt-3 text-[12.5px] text-muted">
          {edge.kind === 'data' ? 'Data edges are used to trace ingestion, processing and serving paths.' : 'Non-data edges document control, security, governance and deployment relationships; they do not carry data.'}
        </p>
        <div className="mt-4 flex gap-2">
          <Button onClick={() => store().reverseEdge(edge.edge.id)}><ArrowLeftRight size={14} /> Reverse direction</Button>
          <Button variant="danger" onClick={() => store().removeEdges([edge.edge.id])}><Trash size={14} /> Delete</Button>
        </div>
      </div>
    );
  }

  const node = arch.nodes.find((n) => n.id === nodeId);
  const def = node && getComponent(node.type);
  if (node && !def) {
    return (
      <div className="p-4 text-[13px]">
        <SectionLabel>Unsupported component</SectionLabel>
        <p className="font-medium">{nodeLabel(node)}</p>
        <p className="mt-1 text-soft">Type <code className="font-sans tabular-nums">{node.type}</code> is not in this version’s catalogue, so the engine cannot evaluate it. It stays on the canvas, with its original settings, so exporting the design keeps it.</p>
        {Object.keys(node.props).length > 0 && (
          <pre className="mt-3 max-h-48 overflow-auto rounded-control border border-line bg-ink p-2 text-[11.5px] text-soft">{JSON.stringify(node.props, null, 2)}</pre>
        )}
        <Button variant="danger" className="mt-4" onClick={() => store().removeNodes([node.id])}><Trash size={14} /> Remove component</Button>
      </div>
    );
  }
  if (!node || !def) {
    return (
      <div className="p-4 text-sm text-muted">
        <SectionLabel>Inspector</SectionLabel>
        Select a component or connection on the canvas to configure it and learn how it fits the architecture.
      </div>
    );
  }
  const props = resolveProps(def, node.props);
  const cost = evaluation.cost.components.find((c) => c.nodeId === node.id);
  const findings = evaluation.validation.findings.filter((f) => f.severity !== 'passed' && f.nodeIds?.includes(node.id));
  const visible = def.properties.filter((p) => !p.visibleWhen || evaluateCondition(p.visibleWhen, props));

  return (
    <div className="p-4">
      <div className="flex items-start gap-3">
        <div className="mt-0.5"><ComponentIcon def={def} size={22} /></div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold leading-tight">{def.name}</h2>
          {def.formerly && <p className="text-[12px] text-muted">formerly {def.formerly}</p>}
          <div className="mt-1.5 flex flex-wrap gap-1.5"><VendorBadge vendor={def.vendor} /><CategoryBadge category={def.category} /></div>
        </div>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-soft">{def.description}</p>

      <div className="mt-4 flex gap-1 border-b border-line" role="tablist">
        {(['configure', 'learn'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`-mb-px border-b-2 px-3 py-1.5 text-[13px] capitalize transition-colors duration-200 ${tab === t ? (t === 'learn' ? 'border-accent text-fg' : 'border-primary text-fg') : 'border-transparent text-muted hover:text-fg'}`}>{t}</button>
        ))}
      </div>

      {tab === 'learn' ? (
        <div className="space-y-3 pt-4"><Az104Lens type={def.type} /><LearnSection def={def} /></div>
      ) : (
        <div className="pt-3">
          <label className="block py-2 text-[13px] text-soft" htmlFor="node-label">Display name
            <input id="node-label" value={node.label ?? ''} placeholder={nodeLabel({ ...node, label: undefined })} onChange={(e) => store().setNodeLabel(node.id, e.target.value)} className="mt-1 w-full rounded-control border border-line bg-ink px-2 py-1.5 text-[13px]" />
          </label>
          <div className="divide-y divide-line/60">
            {visible.map((p) => <PropertyField key={p.key} def={p} value={props[p.key]} onChange={(v) => store().setNodeProp(node.id, p.key, v)} />)}
          </div>
          {!visible.length && <p className="py-2 text-[13px] text-muted">No configurable properties.</p>}

          <div className="mt-4 rounded-control border border-line bg-ink p-3">
            <div className="flex items-baseline justify-between"><SectionLabel>Estimated cost</SectionLabel><span className="font-sans tabular-nums text-sm">{cost && !cost.includedElsewhere ? `${formatUSD(cost.total)}/mo` : 'billed elsewhere'}</span></div>
            {cost?.lines.filter((l) => l.monthly > 0.005).map((l) => (
              <div key={l.label} className="flex justify-between gap-2 text-[12px] text-muted"><span>{l.label}</span><span className="font-sans tabular-nums">{formatUSD(l.monthly)}</span></div>
            ))}
            {cost && cost.nonProduction > 0 && <div className="flex justify-between text-[12px] text-muted"><span>Non-production environments</span><span className="font-sans tabular-nums">{formatUSD(cost.nonProduction)}</span></div>}
            {cost?.notes.map((n) => <p key={n} className="mt-1 text-[11.5px] text-muted">{n}</p>)}
            <p className="mt-2 text-[11.5px] text-muted">{def.costCharacteristics}</p>
          </div>

          {findings.length > 0 && (
            <div className="mt-4">
              <SectionLabel>Findings on this component</SectionLabel>
              <ul className="space-y-1.5">{findings.map((f) => <li key={f.id} className="text-[13px]"><span className={SEVERITY_STYLE[f.severity].text}>●</span> {f.title}</li>)}</ul>
            </div>
          )}

          <Button variant="danger" className="mt-5" onClick={() => store().removeNodes([node.id])}><Trash size={14} /> Remove component</Button>
        </div>
      )}
    </div>
  );
}
