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

function guided(id: string, nodes: NodeSpec[], links: [string, string][], users: number): Architecture {
  const a = design([...nodes, ...ELT], [...links, ...ELT_LINKS]);
  a.mode = 'guided';
  a.scenarioId = id;
  a.settings.environments = ['prod'];
  a.nodes.find((n) => n.id === 'pbi')!.props.viewers = users;
  return a;
}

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
};

describe('scenario difficulty tiers', () => {
  it('has five Easy scenarios and at most five per tier', () => {
    // Medium and Hard reach five as Phase 6b continues.
    expect(SCENARIOS.filter((s) => s.difficulty === 'Easy')).toHaveLength(5);
    for (const d of SCENARIO_DIFFICULTIES) expect(SCENARIOS.filter((s) => s.difficulty === d).length, d).toBeLessThanOrEqual(5);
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
    it(`${id}: the reference design meets every requirement with no errors`, () => {
      const scenario = getScenario(id)!;
      const e = evaluateArchitecture(build());
      const unmet = e.validation.requirements.filter((r) => !r.met).map((r) => `${r.id}: ${r.detail}`);
      expect(unmet).toEqual([]);
      const errors = e.validation.findings.filter((f) => f.severity === 'error').map((f) => f.id);
      expect(errors).toEqual([]);
      expect(e.cost.total).toBeLessThanOrEqual(scenario.budget.monthlyUSD);
      // The defaults are sized for a larger company, so right-sizing is part of the exercise.
      expect(e.cost.total).toBeGreaterThan(scenario.budget.monthlyUSD * 0.15);
    });
  }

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
