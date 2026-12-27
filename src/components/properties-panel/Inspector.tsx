import { useState } from 'react';
import { Az104Connection, Az104Toggle, useAz104Lens } from '../ui/Az104';
import { az104ForComponent } from '../../data/az104';
import { ArrowLeft, ArrowLeftRight, ArrowRight, Cable, ChevronRight, Trash } from 'lucide-react';
import type { ComponentDefinition, PropertyDefinition, PropertyValue } from '../../types';
import { getComponent } from '../../data/components';
import { GLOSSARY } from '../../data/glossary';
import { evaluateCondition, resolveProps } from '../../engine/conditions';
import { nodeLabel } from '../../engine/architecture';
import { explainConnection } from '../../engine/connection-explainer';
import { formatUSD } from '../../engine/requirements';
import type { Evaluation } from '../../engine/evaluate';
import { useArch, useArchitectureApi } from '../../store/architecture-store';
import { Button, CategoryBadge, ComponentIcon, SEVERITY_STYLE, SectionLabel, VendorBadge } from '../ui';
import { tr, tx } from '../../i18n/site';

// i18n: cost | score | validation
const EFFECT_LABEL = { cost: '$', validation: '✓', score: '★' } as const;

function PropertyField({ def, value, onChange }: { def: PropertyDefinition; value: PropertyValue | undefined; onChange: (v: PropertyValue | undefined) => void }) {
  const id = `prop-${def.key}`;
  const label = (
    <label htmlFor={id} className="flex items-center gap-1.5 text-[13px] text-soft">
      {def.label}
      {def.affects?.map((a) => <span key={a} title={tx`Affects ${tr(a)}`} className="font-sans tabular-nums text-[10px] text-muted">{EFFECT_LABEL[a]}</span>)}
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
          <span className="text-muted">{tr('Not set: shown as a decision to make')}</span>
          <button type="button" onClick={() => onChange(def.default)} className="text-[12px] text-primary underline underline-offset-2 hover:text-primary-hover">{tr('Set a value')}</button>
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
        {def.optional && <button type="button" onClick={() => onChange(undefined)} className="shrink-0 text-[11.5px] text-muted underline underline-offset-2 hover:text-fg" aria-label={tx`Clear ${def.label}`}>{tr('Clear')}</button>}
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
      {note ? <Az104Connection note={note} /> : on && <p className="text-[12px] text-muted">{tr('The AZ-104 study guide does not cover this service.')}</p>}
    </div>
  );
}

function LearnSection({ def, next }: { def: ComponentDefinition; next: string }) {
  const l = def.learn;
  const block = (title: string, body: React.ReactNode) => (
    <div className="mb-3"><h4 className="mb-1 text-[13px] font-semibold text-fg">{title}</h4><div className="text-[14px] leading-relaxed text-soft">{body}</div></div>
  );
  const list = (items: string[]) => <ul className="list-disc space-y-0.5 pl-4 marker:text-muted">{items.map((i) => <li key={i}>{i}</li>)}</ul>;
  const more = (title: string, body: React.ReactNode) => (
    <details className="group border-t border-line/60 py-2">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[13px] font-medium text-soft hover:text-fg [&::-webkit-details-marker]:hidden">
        <ChevronRight size={13} className="transition-transform group-open:rotate-90" aria-hidden /> {title}
      </summary>
      <div className="mt-1.5 text-[13.5px] leading-relaxed text-soft">{body}</div>
    </details>
  );
  // Learning notes carry the education accent (used sparingly, for learning content only).
  return (
    <div className="border-l-2 border-accent/70 pl-3">
      {block(tr('What is it?'), l.what)}
      {block(tr('Why is it here?'), l.why)}
      {block(tr('What happens next?'), next)}
      {more(tr('Use it when'), list(l.whenToUse))}
      {more(tr('Avoid it when'), list(l.whenNotToUse))}
      {more(tr('Alternatives in Azure / Databricks'), <ul className="space-y-1">{l.alternatives.map((a) => <li key={a.name}><b className="font-medium text-fg">{a.name}</b> — {a.note}</li>)}</ul>)}
      {more(tr('Trade-offs'), list(l.tradeoffs))}
      {more(tr('Cost impact'), l.costImpact)}
      {more(tr('Security & governance'), l.securityImpact)}
      {more(tr('Integrates with'), list(l.integrations))}
      {more(tr('Limitations'), list(def.limitations))}
      {more(tr('Best practices'), list(def.bestPractices))}
    </div>
  );
}

/** Plain-language definitions, reachable by keyboard and touch. */
function Glossary() {
  return (
    <details className="rounded-control border border-line bg-ink px-3 py-2">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[12.5px] font-medium text-soft hover:text-fg [&::-webkit-details-marker]:hidden">
        <ChevronRight size={13} className="transition-transform group-open:rotate-90" aria-hidden />{tr(' Terms used here')}</summary>
      <dl className="mt-2 space-y-1.5 text-[12.5px] leading-relaxed">
        {GLOSSARY.map((g) => (
          <div key={g.term}><dt className="inline font-medium text-fg">{g.term}: </dt><dd className="inline text-soft">{g.definition}</dd></div>
        ))}
      </dl>
    </details>
  );
}

/**
 * A text outline of the design: every component and connection as a button. It is the
 * keyboard and screen-reader route into the canvas, and it selects the same items the
 * canvas does, so both stay in step.
 */
function Outline({ evaluation }: { evaluation: Evaluation }) {
  const { nodes, edges } = evaluation.graph;
  const select = useArchitectureApi().getState().select;
  if (!nodes.length) return null;
  const item = 'block w-full truncate rounded px-2 py-1 text-left text-[13px] text-fg hover:bg-raised';
  return (
    <nav aria-label={tr('Design outline')} className="mt-4 space-y-3" data-testid="design-outline">
      <div>
        <h4 className="mb-1 text-[12px] font-semibold text-soft">{tr('Components (')}{nodes.length})</h4>
        <ul>{nodes.map((n) => (
          <li key={n.node.id}><button type="button" className={item} onClick={() => select(n.node.id)}>
            {n.label} <span className="text-[11.5px] text-muted">{n.def.shortName}</span>
          </button></li>
        ))}</ul>
      </div>
      {edges.length > 0 && (
        <div>
          <h4 className="mb-1 text-[12px] font-semibold text-soft">{tr('Connections (')}{edges.length})</h4>
          <ul>{edges.map((e) => (
            <li key={e.edge.id}><button type="button" className={item} onClick={() => select(null, e.edge.id)}>
              {e.source.label} → {e.target.label} <span className="text-[11.5px] text-muted">{e.valid ? e.label : tr('not supported')}</span>
            </button></li>
          ))}</ul>
        </div>
      )}
    </nav>
  );
}

/** `storySettings`: the story-only settings to show (none in Free Mode). */
export function Inspector({ evaluation, onStartConnect, storySettings = [] }: { evaluation: Evaluation; onStartConnect?: (id: string) => void; storySettings?: readonly string[] }) {
  const arch = useArch((s) => s.arch);
  const nodeId = useArch((s) => s.selectedNodeId);
  const edgeId = useArch((s) => s.selectedEdgeId);
  const store = useArchitectureApi().getState;
  const [tab, setTab] = useState<'configure' | 'learn'>('configure');

  const edge = evaluation.graph.edges.find((e) => e.edge.id === edgeId);
  if (edge) {
    const x = explainConnection(edge);
    return (
      <div className="p-4" data-testid="connection-inspector">
        <SectionLabel>{tr('Connection')}</SectionLabel>
        <h3 className="text-[16px] font-semibold text-heading">{x.title}</h3>
        <p className="mt-1 text-[13px] text-soft"><b className="font-medium text-fg">{edge.source.label}</b> → <b className="font-medium text-fg">{edge.target.label}</b> <span className="text-muted">· {edge.label}</span></p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Button variant="subtle" onClick={() => store().select(edge.source.node.id)} aria-label={tx`Select the source, ${edge.source.label}`}><ArrowLeft size={13} />{tr(' Source')}</Button>
          <Button variant="subtle" onClick={() => store().select(edge.target.node.id)} aria-label={tx`Select the destination, ${edge.target.label}`}>{tr('Destination ')}<ArrowRight size={13} /></Button>
        </div>
        <dl className="mt-4 space-y-3 border-l-2 border-accent/70 pl-3 text-[14px] leading-relaxed">
          <div><dt className="text-[13px] font-semibold text-fg">{tr('What moves?')}</dt><dd className="text-soft">{x.moves}</dd></div>
          <div><dt className="text-[13px] font-semibold text-fg">{tr('What keeps the data?')}</dt><dd className="text-soft">{x.persists}</dd></div>
          <div><dt className="text-[13px] font-semibold text-fg">{edge.valid ? tr('What the diagram does not say') : tr('What to do')}</dt><dd className="text-soft">{x.unknown}</dd></div>
        </dl>
        <div className="mt-4 flex gap-2">
          <Button onClick={() => store().reverseEdge(edge.edge.id)}><ArrowLeftRight size={14} />{tr(' Reverse direction')}</Button>
          <Button variant="danger" onClick={() => store().removeEdges([edge.edge.id])}><Trash size={14} />{tr(' Delete')}</Button>
          <Button variant="subtle" className="ml-auto" onClick={() => store().select(null)}>{tr('Back to outline')}</Button>
        </div>
      </div>
    );
  }

  const node = arch.nodes.find((n) => n.id === nodeId);
  const def = node && getComponent(node.type);
  if (node && !def) {
    return (
      <div className="p-4 text-[13px]">
        <SectionLabel>{tr('Unsupported component')}</SectionLabel>
        <p className="font-medium">{nodeLabel(node)}</p>
        <p className="mt-1 text-soft">{tr('Type ')}<code className="font-sans tabular-nums">{node.type}</code>{tr(' is not in this version’s catalogue, so the engine cannot evaluate it. It stays on the canvas, with its original settings, so exporting the design keeps it.')}</p>
        {Object.keys(node.props).length > 0 && (
          <pre className="mt-3 max-h-48 overflow-auto rounded-control border border-line bg-ink p-2 text-[11.5px] text-soft">{JSON.stringify(node.props, null, 2)}</pre>
        )}
        <Button variant="danger" className="mt-4" onClick={() => store().removeNodes([node.id])}><Trash size={14} />{tr(' Remove component')}</Button>
      </div>
    );
  }
  if (!node || !def) {
    return (
      <div className="p-4 text-sm text-muted">
        <SectionLabel>{tr('Inspector')}</SectionLabel>{tr('Select a component or connection on the canvas, or in the outline below, to configure it and learn how it fits the architecture.')}<Outline evaluation={evaluation} />
      </div>
    );
  }
  const props = resolveProps(def, node.props);
  const cost = evaluation.cost.components.find((c) => c.nodeId === node.id);
  const findings = evaluation.validation.findings.filter((f) => f.severity !== 'passed' && f.nodeIds?.includes(node.id));
  const visible = def.properties.filter((p) => (p.scope !== 'story' || storySettings.includes(p.key)) && (!p.visibleWhen || evaluateCondition(p.visibleWhen, props)));
  const links = evaluation.graph.edges.filter((e) => e.edge.source === node.id || e.edge.target === node.id);
  const names = (xs: string[]) => [...new Set(xs)].join(', ');
  const dataIn = links.filter((e) => e.edge.target === node.id && e.kind === 'data').map((e) => e.source.label);
  const dataOut = links.filter((e) => e.edge.source === node.id && e.kind === 'data').map((e) => e.target.label);
  const otherOut = links.filter((e) => e.edge.source === node.id && e.kind !== 'data').map((e) => e.target.label);
  const next = [
    dataIn.length ? tx`Data arrives from ${names(dataIn)}.` : '',
    dataOut.length ? tx`Data leaves for ${names(dataOut)}.` : '',
    otherOut.length ? tx`It also links to ${names(otherOut)} for control, security or deployment.` : '',
  ].filter(Boolean).join(' ') || tr('Nothing is connected yet. Connect it to another component to see what happens next.');

  return (
    <div className="p-4">
      <div className="flex items-start gap-3">
        <div className="mt-0.5"><ComponentIcon def={def} size={22} /></div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold leading-tight">{def.name}</h2>
          {def.formerly && <p className="text-[12px] text-muted">{tr('formerly ')}{def.formerly}</p>}
          <div className="mt-1.5 flex flex-wrap gap-1.5"><VendorBadge vendor={def.vendor} /><CategoryBadge category={def.category} /></div>
        </div>
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-soft">{def.description}</p>

      <div className="mt-4 flex gap-1 border-b border-line" role="tablist">
        {(['configure', 'learn'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`-mb-px border-b-2 px-3 py-1.5 text-[13px] capitalize transition-colors duration-200 ${tab === t ? (t === 'learn' ? 'border-accent text-fg' : 'border-primary text-fg') : 'border-transparent text-muted hover:text-fg'}`}>{t === 'configure' ? tr('configure') : tr('learn')}</button>
        ))}
      </div>

      {tab === 'learn' ? (
        <div className="space-y-3 pt-4"><Az104Lens type={def.type} /><LearnSection def={def} next={next} /><Glossary /></div>
      ) : (
        <div className="pt-3">
          <label className="block py-2 text-[13px] text-soft" htmlFor="node-label">{tr('Display name')}<input id="node-label" value={node.label ?? ''} placeholder={nodeLabel({ ...node, label: undefined })} onChange={(e) => store().setNodeLabel(node.id, e.target.value)} className="mt-1 w-full rounded-control border border-line bg-ink px-2 py-1.5 text-[13px]" />
          </label>
          <div className="divide-y divide-line/60">
            {visible.map((p) => <PropertyField key={p.key} def={p} value={props[p.key]} onChange={(v) => store().setNodeProp(node.id, p.key, v)} />)}
          </div>
          {!visible.length && <p className="py-2 text-[13px] text-muted">{tr('No configurable properties.')}</p>}

          <div className="mt-4 rounded-control border border-line bg-ink p-3">
            <div className="flex items-baseline justify-between"><SectionLabel>{tr('Estimated cost')}</SectionLabel><span className="font-sans tabular-nums text-sm">{cost && !cost.includedElsewhere ? tx`${formatUSD(cost.total)}/mo` : tr('billed elsewhere')}</span></div>
            {cost?.lines.filter((l) => l.monthly > 0.005).map((l) => (
              <div key={l.label} className="flex justify-between gap-2 text-[12px] text-muted"><span>{l.label}</span><span className="font-sans tabular-nums">{formatUSD(l.monthly)}</span></div>
            ))}
            {cost && cost.nonProduction > 0 && <div className="flex justify-between text-[12px] text-muted"><span>{tr('Non-production environments')}</span><span className="font-sans tabular-nums">{formatUSD(cost.nonProduction)}</span></div>}
            {cost?.notes.map((n) => <p key={n} className="mt-1 text-[11.5px] text-muted">{n}</p>)}
            <p className="mt-2 text-[11.5px] text-muted">{def.costCharacteristics}</p>
          </div>

          {findings.length > 0 && (
            <div className="mt-4">
              <SectionLabel>{tr('Findings on this component')}</SectionLabel>
              <ul className="space-y-1.5">{findings.map((f) => <li key={f.id} className="text-[13px]"><span className={SEVERITY_STYLE[f.severity].text}>●</span> {f.title}</li>)}</ul>
            </div>
          )}

          {links.length > 0 && (
            <div className="mt-4">
              <SectionLabel>{tr('Connections')}</SectionLabel>
              <ul>{links.map((e) => (
                <li key={e.edge.id}>
                  <button type="button" onClick={() => store().select(null, e.edge.id)} className="block w-full truncate rounded px-2 py-1 text-left text-[13px] text-fg hover:bg-raised">
                    {e.edge.source === node.id ? <>→ {e.target.label}</> : <>← {e.source.label}</>} <span className="text-[11.5px] text-muted">{e.valid ? e.label : tr('not supported')}</span>
                  </button>
                </li>
              ))}</ul>
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            {onStartConnect && (
              <Button onClick={() => onStartConnect(node.id)} title={tr('Connect this component to another one without dragging')}>
                <Cable size={14} />{tr(' Connect to…')}</Button>
            )}
            <Button variant="danger" onClick={() => store().removeNodes([node.id])}><Trash size={14} />{tr(' Remove component')}</Button>
            <Button variant="subtle" onClick={() => store().select(null)}>{tr('Back to outline')}</Button>
          </div>
        </div>
      )}
    </div>
  );
}
