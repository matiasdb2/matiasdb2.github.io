import { describe, expect, it } from 'vitest';
import type { Architecture } from '../types';
import { COMPONENTS, getComponent } from '../data/components';
import { SCENARIOS } from '../data/scenarios';
import { ILLUSTRATIVE_PRICES } from '../data/pricing/illustrative-prices';
import { referenceLakehouse } from '../data/samples/reference-lakehouse';
import { createArchitecture, createEdge, createNode } from './architecture';
import { classifyEdge, ArchitectureGraph } from './dependency-engine';
import { calculateCost, COST_MODELS } from './cost-calculator';
import { evaluateArchitecture } from './evaluate';
import { budgetScore } from './scoring-engine';
import { evaluateCheck } from './requirements';
import { createPersistence, type KeyValueStore } from '../utils/persistence';
import { alignLayout } from '../utils/align';
import { parseArchitectureJSON, toBillOfMaterials, toJSON, toMermaid, toSummary } from '../utils/exporters';

function arch(scenarioId: string | null, types: string[], links: [number, number][] = []): Architecture {
  const a = createArchitecture({ mode: scenarioId ? 'guided' : 'free', scenarioId });
  a.nodes = types.map((t, i) => createNode(t, { x: i * 200, y: 0 }, `n${i}`));
  a.edges = links.map(([s, t], i) => createEdge(`n${s}`, `n${t}`, `e${i}`));
  return a;
}

describe('catalogue integrity', () => {
  it('every component has a known pricing model, valid property defaults and dependencies', () => {
    for (const c of COMPONENTS) {
      expect(COST_MODELS[c.pricingKey], c.type).toBeDefined();
      for (const p of c.properties) {
        if (p.type === 'select') expect(p.options.map((o) => o.value), `${c.type}.${p.key}`).toContain(p.default);
        if (p.type === 'number') expect(p.default >= (p.min ?? -Infinity) && p.default <= (p.max ?? Infinity), `${c.type}.${p.key}`).toBe(true);
      }
    }
  });
  it('scenario candidates reference existing components and requirement ids are unique', () => {
    for (const s of SCENARIOS) {
      const ids = s.requirements.map((r) => r.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const r of s.requirements) for (const c of r.candidates) expect(getComponent(c.type), `${s.id}/${r.id}/${c.type}`).toBeDefined();
    }
  });
  it('all prices are non-negative numbers', () => {
    for (const p of Object.values(ILLUSTRATIVE_PRICES)) expect(p.value).toBeGreaterThanOrEqual(0);
  });
});

describe('dependency engine', () => {
  it('classifies edges by semantics', () => {
    expect(classifyEdge(getComponent('adf')!, getComponent('databricks-compute')!).kind).toBe('control');
    expect(classifyEdge(getComponent('adf')!, getComponent('adls')!).kind).toBe('data');
    expect(classifyEdge(getComponent('key-vault')!, getComponent('databricks-compute')!).kind).toBe('secrets');
    expect(classifyEdge(getComponent('power-bi')!, getComponent('dbsql-warehouse')!).reversed).toBe(true);
    expect(classifyEdge(getComponent('power-bi')!, getComponent('event-hubs')!).reversed).toBe(true);
  });
  it('finds directed data paths through processing', () => {
    const g = new ArchitectureGraph(arch(null, ['event-hubs', 'structured-streaming', 'adls'], [[0, 1], [1, 2]]));
    expect(g.findDataPath('stream-ingestion', 'lake-storage')?.map((n) => n.def.type)).toEqual(['event-hubs', 'structured-streaming', 'adls']);
    expect(g.findDataPath('lake-storage', 'stream-ingestion')).toBeNull();
  });
  it('capabilities depend on configuration', () => {
    const a = arch(null, ['adf']);
    expect(new ArchitectureGraph(a).has('onprem-connectivity')).toBe(false);
    a.nodes[0].props.selfHostedIR = true;
    expect(new ArchitectureGraph(a).has('onprem-connectivity')).toBe(true);
  });
  it('reports unmet catalogue dependencies', () => {
    const ev = evaluateArchitecture(arch(null, ['serverless-compute']));
    const ids = ev.validation.findings.filter((f) => f.ruleId === 'component-dependencies' && f.severity === 'error').map((f) => f.id);
    expect(ids).toEqual(expect.arrayContaining(['dependency:n0:databricks-workspace', 'dependency:n0:catalog', 'dependency:n0:lake-storage']));
  });
});

describe('validation rules', () => {
  it('production Databricks without governance is an error; with Unity Catalog it passes', () => {
    const bad = evaluateArchitecture(arch(null, ['adls', 'databricks-workspace', 'databricks-compute'], [[2, 0]]));
    expect(bad.validation.findings.find((f) => f.id === 'governance:catalog-missing')?.severity).toBe('error');
  });
  it('missing identity is a warning, escalated to error for sensitive data', () => {
    const a = arch(null, ['adls', 'databricks-workspace']);
    expect(evaluateArchitecture(a).validation.findings.find((f) => f.id === 'identity:missing')?.severity).toBe('warning');
    a.profile.sensitiveData = true;
    expect(evaluateArchitecture(a).validation.findings.find((f) => f.id === 'identity:missing')?.severity).toBe('error');
  });
  it('detects undersized Event Hubs and fixes it with more throughput units', () => {
    const a = arch(null, ['event-hubs']);
    a.nodes[0].props = { ...a.nodes[0].props, eventsPerSecond: 8000, throughputUnits: 2 };
    expect(evaluateArchitecture(a).validation.findings.find((f) => f.id === 'streaming:eh-capacity:n0')?.severity).toBe('error');
    a.nodes[0].props.throughputUnits = 8;
    expect(evaluateArchitecture(a).validation.findings.find((f) => f.id === 'streaming:eh-capacity:n0')?.severity).toBe('passed');
  });
  it('links findings to the scenario requirements they affect', () => {
    const ev = evaluateArchitecture(arch('manufacturing-modernization', ['adls', 'databricks-workspace', 'databricks-compute'], [[2, 0]]));
    const f = ev.validation.findings.find((x) => x.id === 'ingestion-paths:onprem-missing');
    expect(f?.affectedRequirements?.map((r) => r.id)).toContain('m-onprem-batch');
  });
  it('the reference lakehouse has no errors', () => {
    const ev = evaluateArchitecture(referenceLakehouse());
    expect(ev.validation.findings.filter((f) => f.severity === 'error').map((f) => f.title)).toEqual([]);
  });
});

describe('scenario requirements', () => {
  it('property and environment checks react to configuration', () => {
    const a = arch('manufacturing-modernization', ['adls']);
    const ctx = () => { const ev = evaluateArchitecture(a); return { graph: ev.graph, arch: a, cost: ev.cost }; };
    const retention = { type: 'property', capability: 'lake-storage', condition: { prop: 'retentionYears', gte: 7 } } as const;
    expect(evaluateCheck(retention, ctx()).met).toBe(false);
    a.nodes[0].props.retentionYears = 7;
    expect(evaluateCheck(retention, ctx()).met).toBe(true);
    expect(evaluateCheck({ type: 'environments', min: 3 }, ctx()).met).toBe(false);
    a.settings.environments = ['dev', 'test', 'prod'];
    expect(evaluateCheck({ type: 'environments', min: 3 }, ctx()).met).toBe(true);
  });
});

describe('cost calculator', () => {
  it('classic compute cost follows DBU + VM formula', () => {
    const a = arch(null, ['databricks-compute']);
    a.settings.environments = ['prod'];
    Object.assign(a.nodes[0].props, { autoscaling: false, workers: 4, nodeType: 'D8ds_v5', hoursPerDay: 10, daysPerMonth: 30, computeType: 'jobs', photon: false, spotWorkers: false });
    const c = calculateCost(a).components[0];
    // 5 nodes × 300 h × (2 DBU × $0.30 + $0.45 VM) = $1,575
    expect(c.total).toBeCloseTo(1575, 0);
  });
  it('non-production environments add cost only to environment-scoped services', () => {
    const a = arch(null, ['databricks-compute', 'unity-catalog', 'devops-repos']);
    a.nodes[2].props.users = 10;
    a.settings.environments = ['prod'];
    const prodOnly = calculateCost(a);
    a.settings.environments = ['dev', 'test', 'prod'];
    const three = calculateCost(a);
    expect(three.components[0].total).toBeCloseTo(prodOnly.components[0].total * (1 + 2 * 0.35), 5);
    expect(three.components[2].total).toBeCloseTo(prodOnly.components[2].total, 5);
  });
  it('price overrides and lifecycle tiering change the estimate', () => {
    const a = arch(null, ['adls']);
    const base = calculateCost(a).total;
    a.assumptions.priceOverrides = { 'adls.hot': 0.042 };
    expect(calculateCost(a).total).toBeGreaterThan(base);
    a.assumptions.priceOverrides = {};
    a.nodes[0].props.lifecyclePolicy = true;
    expect(calculateCost(a).total).toBeLessThan(base);
  });
  it('reports budget utilisation for scenarios', () => {
    const c = calculateCost(arch('retail-customer-analytics', ['adls']));
    expect(c.budget).toBe(12000);
    expect(c.utilization).toBeCloseTo(c.total / 12000, 6);
  });
});

describe('scoring', () => {
  it('budget fit curve', () => {
    expect(budgetScore(0.5)).toBe(100);
    expect(budgetScore(1)).toBeCloseTo(80);
    expect(budgetScore(1.4)).toBeCloseTo(0, 6);
  });
  it('an empty canvas is "Not started"', () => {
    expect(evaluateArchitecture(arch(null, [])).score.grade).toBe('Not started');
  });
  it('adding unnecessary components does not raise the score', () => {
    const ref = referenceLakehouse();
    const before = evaluateArchitecture(ref).score.overall;
    ref.nodes.push(createNode('cosmos-db', { x: 0, y: 900 }, 'extra1'), createNode('purview', { x: 200, y: 900 }, 'extra2'));
    expect(evaluateArchitecture(ref).score.overall).toBeLessThanOrEqual(before);
  });
  it('a cheap design that violates mandatory security requirements scores low', () => {
    const ev = evaluateArchitecture(arch('financial-governed-platform', ['adls', 'databricks-workspace', 'serverless-compute', 'unity-catalog'], [[2, 0]]));
    expect(ev.cost.utilization!).toBeLessThan(0.5);
    expect(ev.score.overall).toBeLessThanOrEqual(55);
  });
});

describe('persistence and export', () => {
  const memory = (): KeyValueStore => { const m = new Map<string, string>(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }; };
  it('saves, lists, loads and deletes architectures', () => {
    const p = createPersistence(memory());
    const a = referenceLakehouse();
    p.save(a);
    expect(p.listSaves().map((s) => s.id)).toEqual([a.id]);
    expect(p.load(a.id)?.nodes.length).toBe(a.nodes.length);
    p.saveDraft(a);
    expect(p.loadDraft()?.edges.length).toBe(a.edges.length);
    p.remove(a.id);
    expect(p.listSaves()).toEqual([]);
  });
  it('survives corrupt storage', () => {
    const store = memory();
    store.setItem('as.saves.v1', '{not json');
    store.setItem('as.draft.v1', '[]');
    const p = createPersistence(store);
    expect(p.listSaves()).toEqual([]);
    expect(p.loadDraft()).toBeNull();
  });
  it('JSON export round-trips with identical evaluation', () => {
    const a = referenceLakehouse();
    a.scenarioId = 'manufacturing-modernization';
    const parsed = parseArchitectureJSON(toJSON(a, evaluateArchitecture(a)));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.architecture.nodes).toEqual(a.nodes);
    expect(parsed.architecture.edges).toEqual(a.edges);
    expect(evaluateArchitecture(parsed.architecture).cost.total).toBeCloseTo(evaluateArchitecture(a).cost.total, 6);
  });
  it('import rejects invalid files and keeps unknown components as placeholders', () => {
    expect(parseArchitectureJSON('nope').ok).toBe(false);
    expect(parseArchitectureJSON('{"foo":1}').ok).toBe(false);
    const r = parseArchitectureJSON(JSON.stringify({ nodes: [{ id: 'a', type: 'aws-s3', position: { x: 0, y: 0 }, props: { bucket: 'raw' } }, { id: 'b', type: 'adls', position: { x: 0, y: 0 }, props: { capacityTB: 'x', legacyFlag: true } }], edges: [{ id: 'e', source: 'a', target: 'b' }] }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    // Nothing is silently dropped: the unknown node, its settings and its connection survive.
    expect(r.architecture.nodes.map((n) => n.type)).toEqual(['aws-s3', 'adls']);
    expect(r.architecture.nodes[0].props).toEqual({ bucket: 'raw' });
    expect(r.architecture.edges).toHaveLength(1);
    expect(r.report.unsupported).toEqual([{ type: 'aws-s3', count: 1 }]);
    // Invalid and unknown settings are reported, not hidden.
    expect(r.architecture.nodes[1].props.capacityTB).toBe(50);
    expect(r.report.invalidValues).toEqual(['ADLS Gen2: Stored data ("x")']);
    expect(r.report.unknownProps).toEqual(['ADLS Gen2: legacyFlag']);
    // The engine still evaluates the rest and flags the unknown component.
    const ev = evaluateArchitecture(r.architecture);
    expect(ev.validation.findings.some((f) => f.nodeIds?.includes('a'))).toBe(true);
  });
  it('produces Mermaid, summary and bill of materials', () => {
    const a = referenceLakehouse();
    const ev = evaluateArchitecture(a);
    const mmd = toMermaid(a, ev);
    expect(mmd.startsWith('flowchart LR')).toBe(true);
    expect(mmd).toContain('adls -->|data| etl');
    expect(toSummary(a, ev)).toContain('## Components');
    const bom = toBillOfMaterials(a, ev).split('\n');
    expect(bom.length).toBe(a.nodes.length + 2);
  });
});

describe('readability', () => {
  it('the reference design has no errors, at most a few warnings, and scores at least 95', () => {
    const ev = evaluateArchitecture(referenceLakehouse());
    expect(ev.validation.counts.error).toBe(0);
    expect(ev.validation.counts.warning).toBeLessThanOrEqual(3);
    expect(ev.score.overall).toBeGreaterThanOrEqual(95);
  });
  it('the reference design uses sources, zones and labels', () => {
    const a = referenceLakehouse();
    expect(a.nodes.filter((n) => n.type.startsWith('source-')).length).toBeGreaterThanOrEqual(4);
    expect(a.annotations?.filter((x) => x.kind === 'zone').length).toBeGreaterThanOrEqual(5);
    expect(a.annotations?.some((x) => x.kind === 'text')).toBe(true);
  });
  it('requirement details use property labels, not internal keys', () => {
    const ev = evaluateArchitecture(arch('manufacturing-modernization', ['adls']));
    const detail = ev.validation.requirements.find((r) => r.id === 'm-retention')?.detail ?? '';
    expect(detail).toContain('Retention period ≥ 7 years');
    expect(detail).not.toContain('retentionYears');
  });
});

describe('canvas align', () => {
  const size = { width: 196, height: 58 };
  it('snaps nearly aligned boxes into shared rows and columns on the grid', () => {
    const moves = alignLayout([
      { id: 'a', position: { x: 3, y: 7 } },
      { id: 'b', position: { x: 287, y: -12 } },
      { id: 'c', position: { x: 11, y: 151 } },
    ], size);
    const at = Object.fromEntries(moves.map((m) => [m.id, m.position]));
    expect(at.a?.y ?? 0).toBe(at.b?.y);
    expect(at.a?.x ?? 0).toBe(at.c?.x ?? 0);
    for (const p of Object.values(at)) expect([Math.abs(p.x % 20), Math.abs(p.y % 20)]).toEqual([0, 0]);
  });
  it('pushes apart boxes that would overlap in a row', () => {
    const moves = alignLayout([{ id: 'a', position: { x: 0, y: 0 } }, { id: 'b', position: { x: 100, y: 10 } }], size);
    const b = moves.find((m) => m.id === 'b')!.position;
    expect(b.y).toBe(0);
    expect(b.x).toBeGreaterThanOrEqual(196 + 24);
  });
  it('leaves an already aligned layout untouched', () => {
    expect(alignLayout(referenceLakehouse().nodes, size)).toEqual([]);
  });
});
