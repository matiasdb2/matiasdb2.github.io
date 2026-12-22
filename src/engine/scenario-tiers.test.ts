import { describe, expect, it } from 'vitest';
import type { Architecture } from '../types';
import { SCENARIOS, SCENARIO_DIFFICULTIES, getScenario } from '../data/scenarios';
import { evaluateArchitecture } from './evaluate';
import { enterpriseGaps } from './requirements';
import { design, type NodeSpec } from './test-support/design';

/** Small, right-sized ELT core shared by the Easy reference designs. */
const ELT: NodeSpec[] = [
  ['adls', 'adls', { capacityTB: 0.1, transactionsMillions: 1 }],
  ['sc', 'serverless-compute', { dbuPerHour: 4, hoursPerDay: 0.5 }],
  ['delta', 'delta-lake'],
  ['wh', 'dbsql-warehouse', { size: '2XS', maxClusters: 1, hoursPerDay: 1 }],
  ['pbi', 'power-bi', { creators: 2 }],
  ['jobs', 'lakeflow-jobs', { jobs: 1 }],
  ['ws', 'databricks-workspace'],
  ['uc', 'unity-catalog'],
  ['entra', 'entra-id'],
];
const ELT_LINKS: [string, string][] = [
  ['adls', 'sc'], ['sc', 'delta'], ['delta', 'wh'], ['wh', 'pbi'], ['jobs', 'sc'], ['ws', 'sc'], ['ws', 'wh'], ['uc', 'delta'], ['uc', 'wh'], ['entra', 'uc'],
];

function guided(id: string, nodes: NodeSpec[], links: [string, string][], users: number, core = ELT, coreLinks = ELT_LINKS, envs = ['prod']): Architecture {
  const a = design([...nodes, ...core], [...links, ...coreLinks]);
  a.mode = 'guided';
  a.scenarioId = id;
  a.settings.environments = envs;
  a.nodes.find((n) => n.id === 'pbi')!.props.viewers = users;
  return a;
}

/** Medium core: quality pipelines, two environments, CI/CD. */
const MEDIUM: NodeSpec[] = [
  ['adls', 'adls', { capacityTB: 1, transactionsMillions: 5, directAccess: 'uc-only' }],
  ['dlt', 'lakeflow-pipelines', { expectations: true }],
  ['delta', 'delta-lake', { rawLayerAccess: 'restricted' }],
  ['wh', 'dbsql-warehouse', { size: '2XS', maxClusters: 1, hoursPerDay: 4 }],
  ['pbi', 'power-bi', { creators: 3 }],
  ['jobs', 'lakeflow-jobs', { jobs: 3 }],
  ['ws', 'databricks-workspace'],
  ['uc', 'unity-catalog'],
  ['entra', 'entra-id'],
  ['repos', 'devops-repos'], ['pipes', 'devops-pipelines'], ['dab', 'asset-bundles', { targets: 2 }],
];
const MEDIUM_LINKS: [string, string][] = [
  ['adls', 'dlt'], ['dlt', 'delta'], ['delta', 'wh'], ['wh', 'pbi'], ['jobs', 'dlt'], ['ws', 'dlt'], ['ws', 'wh'],
  ['uc', 'delta'], ['uc', 'wh'], ['entra', 'uc'], ['repos', 'pipes'], ['pipes', 'dab'], ['dab', 'ws'],
];
const medium = (id: string, nodes: NodeSpec[], links: [string, string][], users: number) => guided(id, nodes, links, users, MEDIUM, MEDIUM_LINKS, ['dev', 'prod']);

/** Hard core: private hub-and-spoke network, fine-grained access, approvals, IaC, audit. */
const HARD: NodeSpec[] = [
  ['adls', 'adls', { capacityTB: 20, transactionsMillions: 50, directAccess: 'uc-only', redundancy: 'ZRS', softDelete: true, retentionYears: 10, lifecyclePolicy: true, immutability: true }],
  ['etl', 'serverless-compute', { dbuPerHour: 8, hoursPerDay: 2 }],
  ['dlt', 'lakeflow-pipelines', { expectations: true }],
  ['delta', 'delta-lake', { rawLayerAccess: 'restricted' }],
  ['wh', 'dbsql-warehouse', { size: 'XS', maxClusters: 2, hoursPerDay: 6 }],
  ['pbi', 'power-bi', { creators: 10, gateway: true }],
  ['jobs', 'lakeflow-jobs', { jobs: 5 }],
  ['ws', 'databricks-workspace', { vnetInjection: true, publicNetworkAccess: 'disabled' }],
  ['uc', 'unity-catalog', { rowFilters: true, columnMasks: true, lineageSystemTables: true, auditSystemTables: true, groupBasedGrants: true }],
  ['entra', 'entra-id', { pim: true }],
  ['kv', 'key-vault'],
  ['mon', 'azure-monitor', { ingestGBPerDay: 2, alertRules: 10 }],
  ['hub', 'vnet', { role: 'hub', subnets: 4, peeringTB: 0 }], ['spoke', 'vnet', { role: 'spoke', subnets: 4, peeringTB: 1 }],
  ['fw', 'azure-firewall', { sku: 'standard', dataProcessedTB: 1 }], ['dns', 'dns-private-resolver'], ['bastion', 'bastion'],
  ['pl', 'private-link', { endpoints: 8, dataProcessedTB: 2 }], ['ncc', 'databricks-ncc', { privateEndpoints: 2, egressPolicy: 'restricted' }],
  ['repos', 'devops-repos'], ['pipes', 'devops-pipelines', { approvalGates: true }], ['dab', 'asset-bundles', { targets: 3 }], ['tf', 'terraform'],
];
const HARD_LINKS: [string, string][] = [
  ['adls', 'etl'], ['adls', 'dlt'], ['jobs', 'etl'], ['ws', 'etl'], ['ws', 'dlt'], ['etl', 'delta'], ['dlt', 'delta'],
  ['delta', 'wh'], ['wh', 'pbi'], ['ws', 'wh'], ['uc', 'delta'], ['uc', 'wh'], ['entra', 'uc'], ['kv', 'etl'],
  ['etl', 'mon'], ['dlt', 'mon'],
  ['repos', 'pipes'], ['pipes', 'dab'], ['pipes', 'tf'], ['dab', 'ws'], ['tf', 'uc'],
  ['hub', 'fw'], ['hub', 'dns'], ['hub', 'bastion'], ['bastion', 'ws'], ['spoke', 'ws'], ['fw', 'ws'], ['dns', 'pl'],
  ['pl', 'adls'], ['pl', 'ws'], ['pl', 'kv'], ['ncc', 'adls'], ['ncc', 'ws'],
];
const hard = (id: string, nodes: NodeSpec[], links: [string, string][], users: number, envs = ['dev', 'test', 'prod']) => guided(id, nodes, links, users, HARD, HARD_LINKS, envs);

/** Reference solutions: built from each scenario's own candidates. */
const REFERENCE: Record<string, () => Architecture> = {
  'easy-sharepoint-finance': () => guided('easy-sharepoint-finance',
    [['src', 'source-sharepoint'], ['lc', 'lakeflow-connect', { connector: 'sharepoint', tables: 25, hoursPerDay: 0.5 }]],
    [['src', 'lc'], ['lc', 'adls']], 10),
  'easy-sql-sales': () => guided('easy-sql-sales',
    [['src', 'source-sqlserver', { location: 'cloud', authentication: 'entra' }], ['lc', 'lakeflow-connect', { connector: 'sqlserver', tables: 8, hoursPerDay: 1 }]],
    [['src', 'lc'], ['lc', 'adls']], 18),
  'easy-sftp-files': () => guided('easy-sftp-files',
    [['src', 'source-sftp', { location: 'cloud', method: 'auto-loader' }], ['al', 'auto-loader', { filesPerDay: 30 }]],
    [['src', 'al'], ['al', 'adls']], 6),
  'easy-salesforce-pipeline': () => guided('easy-salesforce-pipeline',
    [['src', 'source-salesforce'], ['lc', 'lakeflow-connect', { connector: 'salesforce', tables: 6, hoursPerDay: 0.5 }]],
    [['src', 'lc'], ['lc', 'adls']], 13),
  'easy-rest-api': () => guided('easy-rest-api',
    [['src', 'source-rest-api', { authentication: 'none' }]],
    [['src', 'sc']], 4),

  'medium-onprem-erp': () => medium('medium-onprem-erp', [
    ['src', 'source-sqlserver', { location: 'onprem', authentication: 'password' }],
    ['lc', 'lakeflow-connect', { connector: 'sqlserver', hybridNetwork: true, tables: 60, hoursPerDay: 6 }],
    ['vnet', 'vnet', { subnets: 2, peeringTB: 0 }], ['vpn', 'vpn-gateway'], ['kv', 'key-vault'], ['mon', 'azure-monitor', { ingestGBPerDay: 1, alertRules: 5 }],
  ], [['src', 'lc'], ['lc', 'adls'], ['vnet', 'vpn'], ['vpn', 'lc'], ['kv', 'lc'], ['lc', 'mon'], ['dlt', 'mon']], 55),
  'medium-marketing-saas': () => {
    const a = medium('medium-marketing-saas', [
      ['dyn', 'source-dynamics'], ['ga', 'source-saas-app', { app: 'ga4' }], ['sp', 'source-sharepoint'],
      ['lc1', 'lakeflow-connect', { connector: 'dynamics365', tables: 10, hoursPerDay: 1 }],
      ['lc2', 'lakeflow-connect', { connector: 'ga4', tables: 5, hoursPerDay: 1 }],
      ['lc3', 'lakeflow-connect', { connector: 'sharepoint', tables: 3, hoursPerDay: 0.5 }],
      ['mon', 'azure-monitor', { ingestGBPerDay: 1, alertRules: 5 }],
    ], [['dyn', 'lc1'], ['ga', 'lc2'], ['sp', 'lc3'], ['lc1', 'adls'], ['lc2', 'adls'], ['lc3', 'adls'], ['dlt', 'mon']], 32);
    a.nodes.find((n) => n.id === 'uc')!.props.columnMasks = true;
    return a;
  },
  'medium-fleet-telemetry': () => medium('medium-fleet-telemetry', [
    ['eh', 'event-hubs', { throughputUnits: 1, eventsPerSecond: 30 }], ['ss', 'structured-streaming', { latencySeconds: 300 }],
    ['src', 'source-sqlserver', { location: 'cloud', authentication: 'entra' }],
    ['lc', 'lakeflow-connect', { connector: 'sqlserver', tables: 4, hoursPerDay: 1 }],
    ['kv', 'key-vault'], ['mon', 'azure-monitor', { ingestGBPerDay: 1, alertRules: 5 }],
  ], [['eh', 'ss'], ['ss', 'adls'], ['src', 'lc'], ['lc', 'adls'], ['kv', 'ss'], ['ss', 'mon'], ['dlt', 'mon'], ['eh', 'mon']], 22),

  'hard-rag-assistant': () => hard('hard-rag-assistant', [
    ['src', 'source-sharepoint'], ['lc', 'lakeflow-connect', { connector: 'sharepoint', tables: 5, hoursPerDay: 1 }],
    ['emb', 'model-serving', { purpose: 'embedding', billing: 'pay-per-token', inputTokensMillions: 50 }],
    ['llm', 'model-serving', { purpose: 'llm', billing: 'pay-per-token', inputTokensMillions: 300, outputTokensMillions: 30 }],
    ['vs', 'vector-search', { endpointUnits: 1, vectorsMillions: 1.5 }], ['mlflow', 'mlflow'],
    ['app', 'databricks-apps', { purpose: 'agent', authorization: 'user', privateIngress: true, hoursPerDay: 12, daysPerMonth: 22 }],
    ['gw', 'unity-gateway', { usageTracking: true, rateLimits: true, guardrails: true }],
  ], [['src', 'lc'], ['lc', 'adls'], ['delta', 'vs'], ['emb', 'vs'], ['vs', 'llm'], ['ws', 'llm'], ['ws', 'emb'], ['ws', 'vs'], ['uc', 'vs'], ['uc', 'llm'], ['llm', 'mlflow'], ['llm', 'mon'],
    ['llm', 'app'], ['ws', 'app'], ['uc', 'app'], ['gw', 'llm'], ['gw', 'emb'], ['ws', 'gw']], 50, ['dev', 'prod']),
  'hard-cross-region-dr': () => {
    const a = hard('hard-cross-region-dr', [
      ['src', 'source-sqlserver', { location: 'cloud', authentication: 'entra' }],
      ['lc', 'lakeflow-connect', { connector: 'sqlserver', tables: 40, hoursPerDay: 12 }],
    ], [['src', 'lc'], ['lc', 'adls'], ['lc', 'mon']], 110);
    Object.assign(a.nodes.find((n) => n.id === 'ws')!.props, { drPattern: 'passive', failoverTested: true });
    a.nodes.find((n) => n.id === 'adls')!.props.redundancy = 'GRS';
    return a;
  },
  'financial-governed-platform': () => meridian('masked-extract'),
  'hard-health-residency': () => hard('hard-health-residency', [
    ['src', 'source-sqlserver', { location: 'onprem', authentication: 'password', leavesAs: 'masked' }],
    ['lc', 'lakeflow-connect', { connector: 'sqlserver', hybridNetwork: true, tables: 20, hoursPerDay: 2 }],
    ['er', 'expressroute-gateway', { circuit: 'metered-1g' }],
  ], [['src', 'lc'], ['lc', 'adls'], ['er', 'lc'], ['hub', 'er'], ['er', 'ws'], ['kv', 'lc'], ['lc', 'mon']], 70),
  'hard-enterprise-platform': () => hard('hard-enterprise-platform', [
    ['sap', 'source-sap', { location: 'onprem', method: 'adf' }], ['ora', 'source-oracle', { location: 'onprem', method: 'adf' }],
    ['adf', 'adf', { pipelines: 10, runsPerDay: 1, dataMovementGBPerDay: 300, selfHostedIR: true }],
    ['er', 'expressroute-gateway', { circuit: 'metered-1g' }],
    ['crm', 'source-salesforce'], ['lc', 'lakeflow-connect', { connector: 'salesforce', tables: 20, hoursPerDay: 4 }],
    ['purview', 'purview'],
  ], [['sap', 'adf'], ['ora', 'adf'], ['adf', 'adls'], ['er', 'adf'], ['hub', 'er'], ['er', 'ws'], ['kv', 'adf'], ['adf', 'mon'], ['crm', 'lc'], ['lc', 'adls'], ['purview', 'uc']], 390),
};

/**
 * Meridian Bank: retail data may move to Azure, Private Banking client records may not. Three
 * different ways of bringing Private Banking figures in must all pass.
 */
type PrivateBanking = 'aggregates-pushed' | 'masked-extract' | 'hybrid-orchestration' | 'raw-copy';
function meridian(approach: PrivateBanking): Architecture {
  const pb: Record<PrivateBanking, { nodes: NodeSpec[]; links: [string, string][] }> = {
    'aggregates-pushed': {
      nodes: [['pb', 'source-oracle', { location: 'onprem', method: 'file-export', leavesAs: 'aggregated' }]],
      links: [['pb', 'adls']],
    },
    'masked-extract': {
      nodes: [['pb', 'source-oracle', { location: 'onprem', method: 'lakeflow-connect', leavesAs: 'masked' }],
        ['lc2', 'lakeflow-connect', { connector: 'oracle', hybridNetwork: true, tables: 20, hoursPerDay: 2 }]],
      links: [['pb', 'lc2'], ['lc2', 'adls'], ['er', 'lc2'], ['kv', 'lc2'], ['lc2', 'mon']],
    },
    'hybrid-orchestration': {
      nodes: [['pb', 'source-oracle', { location: 'onprem', method: 'adf', leavesAs: 'aggregated' }],
        ['adf', 'adf', { pipelines: 4, runsPerDay: 1, dataMovementGBPerDay: 5, selfHostedIR: true }]],
      links: [['pb', 'adf'], ['adf', 'adls'], ['er', 'adf'], ['kv', 'adf'], ['adf', 'mon']],
    },
    'raw-copy': {
      nodes: [['pb', 'source-oracle', { location: 'onprem', method: 'lakeflow-connect' }],
        ['lc2', 'lakeflow-connect', { connector: 'oracle', hybridNetwork: true, tables: 20, hoursPerDay: 2 }]],
      links: [['pb', 'lc2'], ['lc2', 'adls'], ['er', 'lc2'], ['kv', 'lc2'], ['lc2', 'mon']],
    },
  };
  const a = hard('financial-governed-platform', [
    ['core', 'source-sqlserver', { location: 'onprem', authentication: 'password', restricted: false }],
    ['lc', 'lakeflow-connect', { connector: 'sqlserver', hybridNetwork: true, tables: 150, hoursPerDay: 6 }],
    ['er', 'expressroute-gateway', { circuit: 'metered-1g' }],
    ...pb[approach].nodes,
  ], [['core', 'lc'], ['lc', 'adls'], ['er', 'lc'], ['hub', 'er'], ['er', 'ws'], ['kv', 'lc'], ['lc', 'mon'], ...pb[approach].links], 300);
  a.nodes.find((n) => n.id === 'adls')!.props.redundancy = 'GRS';
  a.nodes.find((n) => n.id === 'kv')!.props.customerManagedKeys = true;
  return a;
}

describe('scenario difficulty tiers', () => {
  it('has five scenarios per tier', () => {
    for (const d of SCENARIO_DIFFICULTIES) expect(SCENARIOS.filter((s) => s.difficulty === d).map((s) => s.id), d).toHaveLength(5);
  });

  it('Hard scenarios require private networking; Easy and Medium do not', () => {
    const needsPrivate = (s: (typeof SCENARIOS)[number]) => s.requirements.some((r) => r.priority === 'must' && JSON.stringify(r.check).includes('"private-network"'));
    for (const s of SCENARIOS) expect(needsPrivate(s), s.id).toBe(s.difficulty === 'Hard');
  });

  it('Easy scenarios need no networking, streaming or second environment', () => {
    for (const s of SCENARIOS.filter((x) => x.difficulty === 'Easy')) {
      expect(s.profile.streaming, s.id).toBe(false);
      expect(s.profile.sensitiveData, s.id).toBe(false);
      expect(s.profile.requiredEnvironments, s.id).toBe(1);
      const types = s.requirements.flatMap((r) => r.candidates.map((c) => c.type));
      expect(types.filter((t) => ['private-link', 'vnet', 'azure-firewall', 'expressroute-gateway', 'vpn-gateway', 'event-hubs'].includes(t)), s.id).toEqual([]);
    }
  });

  for (const [id, build] of Object.entries(REFERENCE)) {
    it(`${id}: the reference design meets every requirement with no errors or warnings`, () => {
      const scenario = getScenario(id)!;
      const e = evaluateArchitecture(build());
      const unmet = e.validation.requirements.filter((r) => !r.met).map((r) => `${r.id}: ${r.detail}`);
      expect(unmet).toEqual([]);
      const errors = e.validation.findings.filter((f) => f.severity === 'error').map((f) => f.id);
      expect(errors).toEqual([]);
      if (scenario.difficulty !== 'Easy') {
        // Easy leaves CI/CD and monitoring to the enterprise notes; higher levels ask for them.
        const warnings = e.validation.findings.filter((f) => f.severity === 'warning').map((f) => f.id);
        // Private networking is taught at the Hard level, so a Medium design with sensitive data may still be warned about it.
        const allowed = scenario.difficulty === 'Medium' ? ['network:private-missing'] : [];
        expect(warnings.filter((w) => !allowed.includes(w))).toEqual([]);
      }
      expect(e.cost.total).toBeLessThanOrEqual(scenario.budget.monthlyUSD);
      // Budgets are a real constraint: the reference uses a meaningful share of it.
      expect(e.cost.total).toBeGreaterThan(scenario.budget.monthlyUSD * (scenario.difficulty === 'Easy' ? 0.15 : 0.4));
    });
  }

  it('Meridian Bank: three different Private Banking designs pass, a raw copy does not', () => {
    for (const approach of ['aggregates-pushed', 'masked-extract', 'hybrid-orchestration'] as const) {
      const e = evaluateArchitecture(meridian(approach));
      expect(e.validation.requirements.filter((r) => !r.met).map((r) => r.id), approach).toEqual([]);
      expect(e.validation.findings.filter((f) => f.severity === 'error').map((f) => f.id), approach).toEqual([]);
    }
    const raw = evaluateArchitecture(meridian('raw-copy'));
    expect(raw.validation.requirements.find((r) => r.id === 'f-private-banking')?.met).toBe(false);
    expect(raw.validation.findings.map((f) => f.id)).toContain('residency:breach:pb');
  });

  it('Meridian Bank: retail data counts as restricted until the source says otherwise', () => {
    const a = meridian('masked-extract');
    delete a.nodes.find((n) => n.id === 'core')!.props.restricted;
    const e = evaluateArchitecture(a);
    expect(e.validation.findings.map((f) => f.id)).toContain('residency:breach:core');
    expect(e.validation.requirements.find((r) => r.id === 'f-private-banking')?.met).toBe(false);
  });

  it('lists enterprise notes only for what the design leaves out', () => {
    const a = REFERENCE['easy-sharepoint-finance']();
    const e = evaluateArchitecture(a);
    const gaps = enterpriseGaps(getScenario(a.scenarioId)!, { graph: e.graph, arch: a, cost: e.cost }).map((g) => g.id);
    expect(gaps).toContain('ent-private-network');
    expect(gaps).toContain('ent-cicd');
    expect(gaps).toContain('ent-access');

    a.nodes.push(...design([['repos', 'devops-repos'], ['pipes', 'devops-pipelines']]).nodes);
    a.settings.environments = ['dev', 'prod'];
    const e2 = evaluateArchitecture(a);
    expect(enterpriseGaps(getScenario(a.scenarioId)!, { graph: e2.graph, arch: a, cost: e2.cost }).map((g) => g.id)).not.toContain('ent-cicd');
  });
});
