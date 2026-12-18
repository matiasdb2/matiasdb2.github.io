import { describe, it, expect } from 'vitest';
import { createArchitecture, createNode, createEdge } from './architecture';
import { evaluateArchitecture } from './evaluate';

function build(scenarioId: string | null, types: string[], links: [number, number][]) {
  const arch = createArchitecture({ mode: scenarioId ? 'guided' : 'free', scenarioId });
  arch.nodes = types.map((t, i) => createNode(t, { x: i * 10, y: 0 }, `n${i}`));
  arch.edges = links.map(([a, b], i) => createEdge(`n${a}`, `n${b}`, `e${i}`));
  return arch;
}

describe('engine', () => {
  it('flags Databricks compute without storage as an error', () => {
    const ev = evaluateArchitecture(build(null, ['databricks-workspace', 'databricks-compute'], []));
    expect(ev.validation.findings.some((f) => f.severity === 'error' && f.title.includes('lake storage'))).toBe(true);
  });
  it('passes ADLS + Databricks + Unity Catalog governance', () => {
    const ev = evaluateArchitecture(build(null, ['adls', 'databricks-workspace', 'databricks-compute', 'unity-catalog'], [[2, 0], [3, 0]]));
    expect(ev.validation.findings.find((f) => f.id === 'governance:catalog')?.severity).toBe('passed');
    expect(ev.cost.total).toBeGreaterThan(0);
  });
  it('changing properties changes cost', () => {
    const a = build(null, ['adls', 'databricks-workspace', 'databricks-compute'], [[2, 0]]);
    const base = evaluateArchitecture(a).cost.total;
    a.nodes[2].props.computeType = 'all-purpose';
    expect(evaluateArchitecture(a).cost.total).toBeGreaterThan(base);
  });
  it('caps the score when mandatory security requirements fail', () => {
    const ev = evaluateArchitecture(build('financial-governed-platform', ['adls', 'databricks-workspace', 'databricks-compute'], [[2, 0]]));
    expect(ev.score.overall).toBeLessThanOrEqual(55);
  });
  it('evaluates scenario path requirements', () => {
    const ev = evaluateArchitecture(build('manufacturing-modernization', ['dbsql-warehouse', 'power-bi'], [[0, 1]]));
    expect(ev.validation.requirements.find((r) => r.id === 'm-bi')?.met).toBe(true);
  });
});
