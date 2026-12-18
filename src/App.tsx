/**
 * MINIMAL STUDIO (interim). Full landing page, scenario library, Zustand store and
 * richer panels are still to be built — see docs/STATUS.md.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { ReactFlow, Background, Controls, MarkerType, type Edge, type Node, type NodeChangeset, type EdgeChangeset, type Connection } from '@xyflow/react';
import type { Architecture, ComponentDefinition, PropertyValue } from './types';
import { CATEGORY_LABELS, CATEGORY_ORDER, componentsInCategory, getComponent } from './data/components';
import { SCENARIOS, getScenario } from './data/scenarios';
import { PRICING_DISCLAIMER } from './data/pricing/illustrative-prices';
import { createArchitecture, createEdge, createNode, nodeLabel } from './engine/architecture';
import { evaluateCondition, resolveProps } from './engine/conditions';
import { evaluateArchitecture } from './engine/evaluate';
import { formatUSD } from './engine/requirements';

const KEY = 'as.draft.v1';
const SEV_COLOR = { error: 'text-red-400', warning: 'text-amber-300', recommendation: 'text-sky-300', passed: 'text-emerald-400' };

function load(): Architecture {
  try {
    const s = localStorage.getItem(KEY);
    if (s) return JSON.parse(s) as Architecture;
  } catch { /* ignore corrupt drafts */ }
  return createArchitecture({ mode: 'free' });
}

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

export default function App() {
  const [arch, setArch] = useState<Architecture>(load);
  const [selected, setSelected] = useState<string | null>(null);
  const measured = useRef(new Map<string, { width: number; height: number }>());
  useEffect(() => localStorage.setItem(KEY, JSON.stringify(arch)), [arch]);
  const ev = useMemo(() => evaluateArchitecture(arch), [arch]);
  const scenario = getScenario(arch.scenarioId);
  const update = (fn: (a: Architecture) => Architecture) => setArch((a) => ({ ...fn(a), updatedAt: new Date().toISOString() }));

  const nodes: Node[] = arch.nodes.map((n) => {
    const def = getComponent(n.type);
    return {
      id: n.id,
      position: n.position,
      selected: n.id === selected,
      measured: measured.current.get(n.id),
      data: { label: `${nodeLabel(n)}${def ? ` · ${def.vendor === 'databricks' ? 'DB' : 'AZ'}` : ''}` },
      style: { borderLeft: `4px solid ${def?.vendor === 'databricks' ? '#ff5f46' : '#4aa3ff'}` },
    };
  });
  const edges: Edge[] = ev.graph.edges.map((e) => ({
    id: e.edge.id,
    source: e.edge.source,
    target: e.edge.target,
    label: e.label,
    animated: e.kind === 'data' && e.valid,
    markerEnd: { type: MarkerType.ArrowClosed },
    style: { stroke: !e.valid ? '#f0606b' : e.kind === 'data' ? '#c5f04a' : '#5b6577', strokeDasharray: e.kind === 'data' ? undefined : '4 4' },
    labelStyle: { fill: '#c4c8d0', fontSize: 10 },
    labelBgStyle: { fill: '#0b0e14' },
  }));

  const onNodesChange = (changes: NodeChangeset) => {
    for (const d of changes.getByType('dimensions')) if (d.dimensions) measured.current.set(d.id, d.dimensions);
    for (const s of changes.getByType('select')) if (s.selected) setSelected(s.id);
    const pos = changes.getByType('position').filter((p) => p.position);
    const rem = new Set(changes.getByType('remove').map((r) => r.id));
    if (!pos.length && !rem.size) return;
    update((a) => ({
      ...a,
      nodes: a.nodes.filter((n) => !rem.has(n.id)).map((n) => {
        const p = pos.find((x) => x.id === n.id);
        return p?.position ? { ...n, position: p.position } : n;
      }),
      edges: a.edges.filter((e) => !rem.has(e.source) && !rem.has(e.target)),
    }));
  };
  const onEdgesChange = (changes: EdgeChangeset) => {
    const rem = new Set(changes.getByType('remove').map((r) => r.id));
    if (rem.size) update((a) => ({ ...a, edges: a.edges.filter((e) => !rem.has(e.id)) }));
  };
  const onConnect = (c: Connection) => {
    if (c.source === c.target) return;
    update((a) => (a.edges.some((e) => e.source === c.source && e.target === c.target) ? a : { ...a, edges: [...a.edges, createEdge(c.source, c.target)] }));
  };
  const add = (def: ComponentDefinition) => {
    const i = arch.nodes.length;
    const node = createNode(def.type, { x: 40 + (i % 5) * 200, y: 40 + Math.floor(i / 5) * 110 });
    update((a) => ({ ...a, nodes: [...a.nodes, node] }));
    setSelected(node.id);
  };

  const sel = arch.nodes.find((n) => n.id === selected);
  const selDef = sel && getComponent(sel.type);
  const setProp = (key: string, v: PropertyValue) =>
    update((a) => ({ ...a, nodes: a.nodes.map((n) => (n.id === selected ? { ...n, props: { ...n.props, [key]: v } } : n)) }));
  const issues = ev.validation.findings.filter((f) => f.severity !== 'passed');

  return (
    <div className="flex h-screen flex-col text-sm">
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-800 px-4 py-2">
        <b className="text-[#c5f04a]">Architecture Studio</b>
        <span className="text-slate-500">preview build · Azure &amp; Databricks</span>
        <select aria-label="Scenario" className="ml-auto rounded bg-slate-900 px-2 py-1" value={arch.scenarioId ?? ''}
          onChange={(e) => update((a) => ({ ...a, scenarioId: e.target.value || null, mode: e.target.value ? 'guided' : 'free' }))}>
          <option value="">Free architecture</option>
          {SCENARIOS.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
        </select>
        {(['dev', 'test', 'prod'] as const).map((env) => (
          <label key={env} className="flex items-center gap-1">
            <input type="checkbox" checked={arch.settings.environments.includes(env)}
              onChange={(e) => update((a) => ({ ...a, settings: { environments: e.target.checked ? [...a.settings.environments, env] : a.settings.environments.filter((x) => x !== env) } }))} />
            {env}
          </label>
        ))}
        <button className="rounded border border-slate-700 px-2 py-1" onClick={() => download('architecture.json', JSON.stringify(arch, null, 2))}>Export JSON</button>
        <button className="rounded border border-slate-700 px-2 py-1" onClick={() => { setSelected(null); setArch(createArchitecture({ mode: 'free' })); }}>Reset</button>
      </header>
      <div className="flex min-h-0 flex-1">
        <aside className="w-56 overflow-y-auto border-r border-slate-800 p-2" aria-label="Component library">
          {CATEGORY_ORDER.map((cat) => (
            <div key={cat} className="mb-3">
              <div className="mb-1 text-xs uppercase text-slate-500">{CATEGORY_LABELS[cat]}</div>
              {componentsInCategory(cat).map((c) => (
                <button key={c.type} title={c.tagline} onClick={() => add(c)} className="block w-full rounded px-2 py-1 text-left hover:bg-slate-800">
                  <span className={c.vendor === 'databricks' ? 'text-[#ff8a75]' : 'text-[#7cc0ff]'}>■</span> {c.shortName}
                </button>
              ))}
            </div>
          ))}
        </aside>
        <main className="relative flex-1">
          <ReactFlow nodes={nodes} edges={edges} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
            onPaneClick={() => setSelected(null)} forceColorMode="dark" fitView deleteKeyCode={['Backspace', 'Delete']}>
            <Background />
            <Controls />
          </ReactFlow>
          {!arch.nodes.length && <p className="pointer-events-none absolute inset-0 grid place-items-center text-slate-500">Click components on the left, then drag between node handles to connect them.</p>}
        </main>
        <aside className="w-96 space-y-4 overflow-y-auto border-l border-slate-800 p-3">
          {sel && selDef && (
            <section>
              <h2 className="font-semibold">{selDef.name}{selDef.formerly && <span className="text-slate-500"> (formerly {selDef.formerly})</span>}</h2>
              <p className="my-1 text-slate-400">{selDef.description}</p>
              {selDef.properties.filter((p) => !p.visibleWhen || evaluateCondition(p.visibleWhen, resolveProps(selDef, sel.props))).map((p) => {
                const v = resolveProps(selDef, sel.props)[p.key];
                return (
                  <label key={p.key} className="mt-2 flex items-center justify-between gap-2">
                    <span title={p.help}>{p.label}{'unit' in p && p.unit ? ` (${p.unit})` : ''}</span>
                    {p.type === 'boolean' ? <input type="checkbox" checked={v === true} onChange={(e) => setProp(p.key, e.target.checked)} />
                      : p.type === 'select' ? <select className="w-40 rounded bg-slate-900" value={String(v)} onChange={(e) => setProp(p.key, e.target.value)}>{p.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                      : <input type="number" className="w-24 rounded bg-slate-900 px-1" value={Number(v)} min={p.min} max={p.max} step={p.step} onChange={(e) => setProp(p.key, Number(e.target.value))} />}
                  </label>
                );
              })}
              <p className="mt-2 text-slate-400"><b>Why:</b> {selDef.learn.why}</p>
              <p className="text-slate-400"><b>Avoid when:</b> {selDef.learn.whenNotToUse.join(' ')}</p>
              <button className="mt-2 rounded border border-red-800 px-2 py-1 text-red-300" onClick={() => { update((a) => ({ ...a, nodes: a.nodes.filter((n) => n.id !== sel.id), edges: a.edges.filter((e) => e.source !== sel.id && e.target !== sel.id) })); setSelected(null); }}>Delete component</button>
            </section>
          )}
          <section aria-label="Score">
            <h2 className="font-semibold">Score: {ev.score.overall}/100 · {ev.score.grade}</h2>
            {ev.score.dimensions.map((d) => <div key={d.dimension} className="flex justify-between text-slate-400"><span>{d.label}</span><span>{d.score === null ? 'n/a' : Math.round(d.score)}</span></div>)}
            {ev.score.caps.map((c) => <p key={c.reason} className="text-amber-300">Capped at {c.limit}: {c.reason}</p>)}
          </section>
          <section aria-label="Cost">
            <h2 className="font-semibold">Estimated cost: {formatUSD(ev.cost.total)}/month{ev.cost.budget !== null && ` · ${Math.round((ev.cost.utilization ?? 0) * 100)}% of ${formatUSD(ev.cost.budget)}`}</h2>
            {ev.cost.components.filter((c) => c.total > 0).sort((a, b) => b.total - a.total).map((c) => <div key={c.nodeId} className="flex justify-between text-slate-400"><span>{c.name}</span><span>{formatUSD(c.total)}</span></div>)}
            <p className="mt-1 text-xs text-slate-500">{PRICING_DISCLAIMER}</p>
          </section>
          {scenario && (
            <section aria-label="Requirements">
              <h2 className="font-semibold">Requirements — {scenario.title}</h2>
              {ev.validation.requirements.map((r) => <p key={r.id} className={r.met ? 'text-emerald-400' : 'text-red-400'} title={r.detail}>{r.met ? '✓' : '✗'} {r.title} <span className="text-slate-500">({r.priority})</span></p>)}
            </section>
          )}
          <section aria-label="Validation">
            <h2 className="font-semibold">Validation: {ev.validation.counts.error} errors · {ev.validation.counts.warning} warnings · {ev.validation.counts.passed} passed</h2>
            {issues.map((f) => (
              <details key={f.id} className="mt-1">
                <summary className={SEV_COLOR[f.severity]}>{f.title}</summary>
                <p className="text-slate-400">{f.what} <i>{f.why}</i></p>
                {f.fix && <p className="text-slate-300">Fix: {f.fix}</p>}
              </details>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}
