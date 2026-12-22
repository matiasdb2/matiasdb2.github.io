import { describe, expect, it } from 'vitest';
import type { Architecture } from '../types';
import { evaluateArchitecture } from './evaluate';
import { USAGE_RANGE } from './cost-calculator';
import { scoredFindings } from './scoring-engine';
import { design, finding, findings, type NodeSpec } from './test-support/design';

const evalOf = (a: Architecture) => evaluateArchitecture(a);
const cost = (a: Architecture, id: string) => evalOf(a).cost.components.find((c) => c.nodeId === id)!;

/** The Easy "Sales Reporting from an Azure SQL Database" reference design. */
function easySales(extra: NodeSpec[] = [], links: [string, string][] = []): Architecture {
  const a = design([
    ['src', 'source-sqlserver', { location: 'cloud', authentication: 'entra' }],
    ['lc', 'lakeflow-connect', { connector: 'sqlserver', tables: 8, hoursPerDay: 1 }],
    ['adls', 'adls', { capacityTB: 0.1, transactionsMillions: 1 }],
    ['sc', 'serverless-compute', { dbuPerHour: 4, hoursPerDay: 0.5 }],
    ['delta', 'delta-lake'],
    ['wh', 'dbsql-warehouse', { size: '2XS', maxClusters: 1, hoursPerDay: 1 }],
    ['pbi', 'power-bi', { creators: 2, viewers: 18 }],
    ['jobs', 'lakeflow-jobs', { jobs: 1 }],
    ['ws', 'databricks-workspace'],
    ['uc', 'unity-catalog'],
    ['entra', 'entra-id'],
    ...extra,
  ], [
    ['src', 'lc'], ['lc', 'adls'], ['adls', 'sc'], ['sc', 'delta'], ['delta', 'wh'], ['wh', 'pbi'],
    ['jobs', 'lc'], ['jobs', 'sc'], ['ws', 'sc'], ['ws', 'wh'], ['uc', 'delta'], ['uc', 'wh'], ['entra', 'uc'],
    ...links,
  ]);
  a.mode = 'guided';
  a.scenarioId = 'easy-sql-sales';
  a.settings.environments = ['prod'];
  return a;
}

describe('cost ranges', () => {
  it('autoscaling compute ranges from its minimum to its maximum size', () => {
    const a = design([['dbc', 'databricks-compute', { autoscaling: true, minWorkers: 2, workers: 8, avgUtilization: 50, hoursPerDay: 4 }]]);
    a.settings.environments = ['prod'];
    const c = cost(a, 'dbc');
    expect(c.low).toBeLessThan(c.total);
    expect(c.high).toBeGreaterThan(c.total);
    const fixed = design([['dbc', 'databricks-compute', { autoscaling: false, workers: 4, hoursPerDay: 4 }]]);
    fixed.settings.environments = ['prod'];
    const f = cost(fixed, 'dbc');
    expect(f.low).toBeCloseTo(f.total);
    expect(f.high).toBeCloseTo(f.total);
  });

  it('usage volumes run from half to double the entered value', () => {
    const a = design([['aoai', 'azure-openai', { modelClass: 'mini', inputTokensMillions: 100, outputTokensMillions: 10 }]]);
    const c = cost(a, 'aoai');
    expect(c.low).toBeCloseTo(c.total * USAGE_RANGE.low);
    expect(c.high).toBeCloseTo(c.total * USAGE_RANGE.high);
  });

  it('a multi-cluster warehouse ranges between its minimum and maximum clusters', () => {
    const a = design([['wh', 'dbsql-warehouse', { size: 'S', minClusters: 1, maxClusters: 4, hoursPerDay: 8 }]]);
    const c = cost(a, 'wh');
    expect(c.high / c.low).toBeCloseTo(4);
  });

  it('report totals add up the component ranges', () => {
    const r = evalOf(easySales()).cost;
    expect(r.low).toBeLessThanOrEqual(r.total);
    expect(r.high).toBeGreaterThanOrEqual(r.total);
  });
});

describe('who bills', () => {
  it('splits classic compute into Azure VMs and Databricks DBUs', () => {
    const a = design([['dbc', 'databricks-compute', { workers: 2, hoursPerDay: 4 }]]);
    const c = cost(a, 'dbc');
    expect(c.lines.find((l) => l.label.startsWith('DBUs'))?.family).toBe('databricks');
    expect(c.lines.filter((l) => l.label.includes('VM')).every((l) => l.family === 'azure')).toBe(true);
  });

  it('puts model usage under AI and the families add up to the total', () => {
    const a = design([
      ['aoai', 'azure-openai', { inputTokensMillions: 10 }], ['adls', 'adls'], ['sc', 'serverless-compute', { dbuPerHour: 4, hoursPerDay: 1 }],
    ]);
    const r = evalOf(a).cost;
    expect(r.byFamily.ai).toBeGreaterThan(0);
    expect(r.byFamily.azure).toBeGreaterThan(0);
    expect(r.byFamily.databricks).toBeGreaterThan(0);
    expect(r.byFamily.ai + r.byFamily.azure + r.byFamily.databricks).toBeCloseTo(r.total);
  });
});

describe('incomplete estimates', () => {
  it('a usage-billed service with no usage entered is incomplete, not free', () => {
    const a = design([['aoai', 'azure-openai', { modelClass: 'mini', inputTokensMillions: 0, outputTokensMillions: 0 }]]);
    expect(cost(a, 'aoai').incomplete).toMatch(/No usage entered/);
    const b = design([['aoai', 'azure-openai', { modelClass: 'mini', inputTokensMillions: 5, outputTokensMillions: 1 }]]);
    expect(cost(b, 'aoai').incomplete).toBeUndefined();
  });

  it('a genuine free tier stays $0 without being flagged', () => {
    const a = design([['pipes', 'devops-pipelines', { hostedParallelJobs: 1, selfHostedParallelJobs: 0 }], ['fn', 'azure-functions', { executionsMillions: 0.5 }]]);
    expect(cost(a, 'pipes').incomplete).toBeUndefined();
    expect(cost(a, 'fn').incomplete).toBeUndefined();
  });

  it('services billed elsewhere are not flagged', () => {
    expect(cost(design([['uc', 'unity-catalog']]), 'uc').incomplete).toBeUndefined();
  });
});

describe('budget', () => {
  it('flags a high estimate over budget even when the expected cost fits', () => {
    const a = easySales();
    const wh = a.nodes.find((n) => n.id === 'wh')!;
    Object.assign(wh.props, { size: '2XS', minClusters: 1, maxClusters: 10, hoursPerDay: 1 });
    const ev = evalOf(a);
    expect(ev.cost.total).toBeLessThanOrEqual(ev.cost.budget!);
    expect(ev.cost.high).toBeGreaterThan(ev.cost.budget!);
    expect(finding(a, 'budget:high-range')?.severity).toBe('recommendation');
    expect(finding(easySales(), 'budget:high-range')).toBeUndefined();
  });
});

describe('scoring', () => {
  it('follow-on findings point at their root cause and are counted once', () => {
    const a = design([['adls', 'adls'], ['dbc', 'databricks-compute'], ['ws', 'databricks-workspace'], ['wh', 'dbsql-warehouse']],
      [['adls', 'dbc'], ['ws', 'dbc'], ['dbc', 'wh']], { production: true });
    const dep = finding(a, 'dependency:wh:catalog');
    expect(dep?.rootCause?.id).toBe('governance:catalog-missing');
    expect(scoredFindings(findings(a)).some((f) => f.id === 'dependency:wh:catalog')).toBe(false);
  });

  it('a satisfied dependency earns no credit, so unconnected extras do not raise the score', () => {
    const base = evalOf(easySales()).score.overall;
    const padded = evalOf(easySales([['kv', 'key-vault'], ['pur', 'purview'], ['mon2', 'mlflow']])).score.overall;
    expect(padded).toBeLessThanOrEqual(base);
  });

  it('adding controls the workload does not need does not raise the score', () => {
    const base = evalOf(easySales()).score.overall;
    const extra = evalOf(easySales(
      [['kv', 'key-vault'], ['pl', 'private-link', { endpoints: 2 }], ['fw', 'azure-firewall'], ['vnet', 'vnet']],
      [['kv', 'sc'], ['pl', 'adls'], ['vnet', 'fw']],
    )).score.overall;
    expect(extra).toBeLessThanOrEqual(base);
  });
});

describe('not required here', () => {
  it('lists the controls an Easy workload does not call for', () => {
    const controls = evalOf(easySales()).validation.notRequired.map((n) => n.control);
    expect(controls).toEqual(expect.arrayContaining(['Azure Key Vault', 'Private Link', 'ExpressRoute or a VPN gateway', 'Azure Firewall']));
  });

  it('drops a control once the workload needs it or the design has it', () => {
    const sensitive = design([['adls', 'adls'], ['sc', 'serverless-compute']], [['adls', 'sc']], { sensitiveData: true });
    expect(evalOf(sensitive).validation.notRequired.map((n) => n.control)).not.toContain('Private Link');
    const withVault = evalOf(easySales([['kv', 'key-vault']], [['kv', 'sc']])).validation.notRequired.map((n) => n.control);
    expect(withVault).not.toContain('Azure Key Vault');
  });

  it('lists a second region only when the recovery needs are stated and do not require one', () => {
    const undecided = design([['ws', 'databricks-workspace']]);
    expect(evalOf(undecided).validation.notRequired.map((n) => n.control)).not.toContain('A second region (disaster recovery)');
    const tolerate = design([['ws', 'databricks-workspace']], [], { regionalOutage: 'tolerate', criticality: 'low' });
    expect(evalOf(tolerate).validation.notRequired.map((n) => n.control)).toContain('A second region (disaster recovery)');
  });
});
