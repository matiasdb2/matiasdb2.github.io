import { describe, expect, it } from 'vitest';
import { evaluateArchitecture } from './evaluate';
import { design, finding, findings, type NodeSpec } from './test-support/design';

/** A minimal governed lakehouse to attach the new components to. */
const BASE: NodeSpec[] = [
  ['ws', 'databricks-workspace'],
  ['uc', 'unity-catalog'],
  ['adls', 'adls'],
  ['delta', 'delta-lake'],
  ['wh', 'dbsql-warehouse'],
];
const BASE_LINKS: [string, string][] = [['adls', 'delta'], ['delta', 'wh'], ['uc', 'delta'], ['uc', 'wh'], ['ws', 'wh']];
const build = (nodes: NodeSpec[], links: [string, string][] = [], profile = {}) => design([...BASE, ...nodes], [...BASE_LINKS, ...links], profile);
const cost = (a: ReturnType<typeof design>, id: string) => evaluateArchitecture(a).cost.components.find((c) => c.nodeId === id)!;

describe('Databricks Apps', () => {
  it('costs DBUs per running hour by size', () => {
    expect(cost(build([['app', 'databricks-apps']]), 'app').production).toBeCloseTo(0.5 * 24 * 30 * 0.75);
    expect(cost(build([['app', 'databricks-apps', { size: 'large', hoursPerDay: 10, daysPerMonth: 22 }]]), 'app').production).toBeCloseTo(1 * 10 * 22 * 0.75);
  });

  it('an agent app without a generation model is flagged', () => {
    const a = build([['app', 'databricks-apps', { purpose: 'agent' }], ['vs', 'vector-search'], ['emb', 'model-serving', { purpose: 'embedding', billing: 'pay-per-token' }]], [['vs', 'app'], ['emb', 'vs']]);
    expect(finding(a, 'dependency:app:llm')?.severity).toBe('warning');
    const b = build([['app', 'databricks-apps', { purpose: 'data-app' }]], [['wh', 'app']]);
    expect(finding(b, 'dependency:app:llm')).toBeUndefined();
  });

  it('warns when the app identity hides per-user filters', () => {
    const nodes: NodeSpec[] = [['app', 'databricks-apps'], ['entra', 'entra-id']];
    const a = build(nodes, [['wh', 'app']], { sensitiveData: true });
    a.nodes.find((n) => n.id === 'uc')!.props.rowFilters = true;
    expect(finding(a, 'ai-platform:app-identity:app')?.severity).toBe('warning');
    a.nodes.find((n) => n.id === 'app')!.props.authorization = 'user';
    expect(finding(a, 'ai-platform:app-identity:app')).toBeUndefined();
  });

  it('warns when a private workspace has a public app', () => {
    const a = build([['app', 'databricks-apps']], [['wh', 'app']]);
    a.nodes.find((n) => n.id === 'ws')!.props.publicNetworkAccess = 'disabled';
    expect(finding(a, 'ai-platform:app-public:app')?.severity).toBe('warning');
    a.nodes.find((n) => n.id === 'app')!.props.privateIngress = true;
    expect(finding(a, 'ai-platform:app-public:app')).toBeUndefined();
  });

  it('needs a Premium workspace', () => {
    const a = build([['app', 'databricks-apps']], [['wh', 'app']]);
    a.nodes.find((n) => n.id === 'ws')!.props.tier = 'standard';
    expect(finding(a, 'ai-platform:apps-tier')?.severity).toBe('error');
  });
});

describe('AI/BI dashboards', () => {
  it('needs a SQL warehouse and has no separate charge', () => {
    const alone = design([['dash', 'aibi-dashboards'], ['uc', 'unity-catalog']]);
    expect(finding(alone, 'dependency:dash:sql-serving')?.severity).toBe('error');
    const a = build([['dash', 'aibi-dashboards']], [['wh', 'dash']]);
    expect(cost(a, 'dash').total).toBe(0);
  });

  it('warns when viewers inherit the publisher’s permissions on filtered data', () => {
    const a = build([['dash', 'aibi-dashboards']], [['wh', 'dash']], { sensitiveData: true });
    a.nodes.find((n) => n.id === 'uc')!.props.columnMasks = true;
    expect(finding(a, 'ai-platform:dashboard-sharing:dash')?.severity).toBe('warning');
    a.nodes.find((n) => n.id === 'dash')!.props.sharing = 'viewer';
    expect(finding(a, 'ai-platform:dashboard-sharing:dash')).toBeUndefined();
  });

  it('Genie adds natural-language questions', () => {
    const a = build([['dash', 'aibi-dashboards', { genie: true }]], [['wh', 'dash']]);
    expect(evaluateArchitecture(a).graph.has('nl-query')).toBe(true);
  });
});

describe('AI Functions', () => {
  it('are an error on a Classic warehouse', () => {
    const a = build([]);
    Object.assign(a.nodes.find((n) => n.id === 'wh')!.props, { warehouseType: 'classic', aiFunctions: 'task' });
    expect(finding(a, 'ai-platform:functions-classic:wh')?.severity).toBe('error');
  });

  it('add inference cost to the compute that calls them, and flag a missing volume', () => {
    const a = build([['etl', 'serverless-compute', { aiFunctions: 'task', aiFunctionWorkload: 'parse', aiFunctionThousands: 20 }]]);
    const c = cost(a, 'etl');
    expect(c.lines.find((l) => l.label.startsWith('AI Functions'))?.monthly).toBeCloseTo(20 * 1.5);
    const b = build([['etl', 'serverless-compute', { aiFunctions: 'task' }]]);
    expect(evaluateArchitecture(b).cost.incomplete.join(' ')).toContain('AI Functions volume not estimated');
  });

  it('ai_query needs a model endpoint', () => {
    const a = build([['etl', 'serverless-compute', { aiFunctions: 'ai-query' }]]);
    expect(finding(a, 'dependency:etl:model-serving')?.severity).toBe('warning');
  });
});

describe('Unity Gateway and AI telemetry', () => {
  const ai: NodeSpec[] = [['llm', 'model-serving', { purpose: 'llm', billing: 'pay-per-token', inputTokensMillions: 10 }]];

  it('recommends usage tracking for production AI, and escalates when regulated', () => {
    expect(finding(build(ai, [['ws', 'llm']], { production: true }), 'ai-platform:telemetry')?.severity).toBe('recommendation');
    expect(finding(build(ai, [['ws', 'llm']], { production: true, regulated: true }), 'ai-platform:telemetry')?.severity).toBe('warning');
    const covered = build([...ai, ['gw', 'unity-gateway']], [['ws', 'llm'], ['gw', 'llm']], { production: true, regulated: true });
    expect(finding(covered, 'ai-platform:telemetry')).toBeUndefined();
  });

  it('does not invent a price for logging', () => {
    const a = build([...ai, ['gw', 'unity-gateway']], [['gw', 'llm']]);
    expect(cost(a, 'gw').total).toBe(0);
    expect(evaluateArchitecture(a).cost.incomplete.join(' ')).toContain('billed per KB of logged payload');
  });

  it('treats logged prompts as sensitive data', () => {
    const a = build([...ai, ['gw', 'unity-gateway', { inferenceTables: true }]], [['gw', 'llm']], { sensitiveData: true });
    expect(finding(a, 'ai-platform:inference-tables:gw')?.severity).toBe('recommendation');
  });
});

describe('storage and governance detail', () => {
  it('ABAC policies count as fine-grained access', () => {
    const a = build([]);
    a.nodes.find((n) => n.id === 'uc')!.props.abacPolicies = true;
    expect(evaluateArchitecture(a).graph.has('fine-grained-access')).toBe(true);
  });

  it('a volume is a Unity Catalog object', () => {
    const a = design([['vol', 'uc-volume'], ['adls', 'adls']], [['adls', 'vol']]);
    expect(finding(a, 'dependency:vol:catalog')?.severity).toBe('error');
    expect(finding(build([['vol', 'uc-volume']], [['adls', 'vol']]), 'dependency:vol:catalog')?.severity).toBe('passed');
  });

  it('Bicep provides infrastructure as code without Databricks objects', () => {
    expect(evaluateArchitecture(design([['bicep', 'bicep']])).graph.has('infrastructure-as-code')).toBe(true);
  });
});

describe('SaaS sources', () => {
  it('an application with no connector cannot use Lakeflow Connect', () => {
    const a = build([['src', 'source-saas-app', { app: 'other', method: 'lakeflow-connect' }], ['lc', 'lakeflow-connect']], [['src', 'lc'], ['lc', 'adls']]);
    expect(finding(a, 'sources:no-connector:src')?.severity).toBe('warning');
    expect(finding(a, 'sources:connector:src')).toBeUndefined();
  });

  it('recommends incremental extraction in production', () => {
    const a = build([['src', 'source-saas-app', { app: 'other', method: 'adf', incremental: 'full' }], ['adf', 'adf']], [['src', 'adf'], ['adf', 'adls']], { production: true });
    expect(finding(a, 'sources:full-extract:src')?.severity).toBe('recommendation');
    expect(findings(a).some((f) => f.id === 'sources:no-connector:src')).toBe(false);
  });
});
