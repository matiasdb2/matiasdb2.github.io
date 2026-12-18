import { describe, expect, it } from 'vitest';
import type { Architecture, PropertyValues } from '../types';
import { createArchitecture, createEdge, createNode } from './architecture';
import { calculateCost } from './cost-calculator';
import { environmentRole, normalizeEnvironments, summarizeEnvironments } from './environments';
import { evaluateArchitecture } from './evaluate';
import { parseArchitectureJSON, toJSON } from '../utils/exporters';

type NodeSpec = [id: string, type: string, props?: PropertyValues];

function design(nodes: NodeSpec[], links: [string, string][] = [], profile: Partial<Architecture['profile']> = {}): Architecture {
  const a = createArchitecture({ mode: 'free', scenarioId: null });
  a.nodes = nodes.map(([id, type, props], i) => {
    const n = createNode(type, { x: i * 220, y: 0 }, id);
    n.props = { ...n.props, ...props };
    return n;
  });
  a.edges = links.map(([s, t], i) => createEdge(s, t, `e${i}`));
  a.profile = { ...a.profile, ...profile };
  return a;
}

const finding = (a: Architecture, id: string) => evaluateArchitecture(a).validation.findings.find((f) => f.id === id);

describe('environments', () => {
  // Enough nodes for the rule to run (it skips near-empty canvases).
  const withEnvs = (envs: string[]) => {
    const a = design([['adls', 'adls'], ['ws', 'databricks-workspace']], [], { production: true, requiredEnvironments: 3 });
    a.settings.environments = envs;
    return a;
  };

  it('maps common names to roles, case-insensitively', () => {
    expect(['dev', 'Development'].map(environmentRole)).toEqual(['development', 'development']);
    expect(['test', 'UAT', 'qa', 'staging', 'stage', 'preprod', 'SIT'].map(environmentRole)).toEqual(Array(7).fill('pre-production'));
    expect(['prod', 'Production', 'PRD'].map(environmentRole)).toEqual(['production', 'production', 'production']);
    expect(environmentRole('foo')).toBeNull();
    expect(normalizeEnvironments(['PROD', ' uat ', 'dev', 'uat'])).toEqual(['dev', 'uat', 'prod']);
  });

  it('["dev","uat","prod"] passes', () => {
    const f = finding(withEnvs(['dev', 'uat', 'prod']), 'environments:count');
    expect(f?.severity).toBe('passed');
    expect(f?.what).toContain('3 environments declared (dev, uat, prod)');
  });

  it('["dev","prod"] still fails', () => {
    const f = finding(withEnvs(['dev', 'prod']), 'environments:count');
    expect(f?.severity).toBe('error');
    expect(f?.what).toContain('2 environments declared (dev, prod); 3 expected');
  });

  it('["dev","staging","prod"] passes', () => {
    expect(finding(withEnvs(['dev', 'staging', 'prod']), 'environments:count')?.severity).toBe('passed');
  });

  it('["dev","foo","prod"] counts 3 and names the unrecognised environment', () => {
    const a = withEnvs(['dev', 'foo', 'prod']);
    expect(finding(a, 'environments:count')?.severity).toBe('passed');
    const note = finding(a, 'environments:unrecognised');
    expect(note?.severity).toBe('recommendation');
    expect(note?.title).toContain('foo');
    expect(finding(withEnvs(['dev', 'uat', 'prod']), 'environments:unrecognised')).toBeUndefined();
  });

  it('recognises prd/production as production', () => {
    expect(finding(withEnvs(['dev', 'uat', 'prd']), 'environments:no-prod')).toBeUndefined();
    expect(finding(withEnvs(['dev', 'uat', 'qa']), 'environments:no-prod')?.severity).toBe('recommendation');
  });

  it('costs uat (and unrecognised names) exactly like test', () => {
    const cost = (envs: string[]) => {
      const a = design([['c', 'databricks-compute']]);
      a.settings.environments = envs;
      return calculateCost(a).total;
    };
    expect(cost(['dev', 'uat', 'prod'])).toBeCloseTo(cost(['dev', 'test', 'prod']), 6);
    expect(cost(['dev', 'foo', 'prod'])).toBeCloseTo(cost(['dev', 'test', 'prod']), 6);
    expect(cost(['dev', 'prod'])).toBeLessThan(cost(['dev', 'uat', 'prod']));
    expect(summarizeEnvironments(['dev', 'uat', 'prod']).nonProductionCount).toBe(2);
  });

  it('import keeps uat and custom names, skips invalid ones with a warning, and round-trips', () => {
    const a = design([['adls', 'adls']]);
    a.settings.environments = ['dev', 'uat', 'prod'];
    const json = JSON.parse(toJSON(a, evaluateArchitecture(a)));
    json.architecture.settings.environments = ['dev', 'UAT', 'prod', 'qa-2', '', 42, 'has space'];
    const r = parseArchitectureJSON(JSON.stringify(json));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.architecture.settings.environments).toEqual(['dev', 'uat', 'qa-2', 'prod']);
    expect(r.warnings.join(' ')).toContain('"has space"');
    const again = parseArchitectureJSON(toJSON(r.architecture, evaluateArchitecture(r.architecture)));
    expect(again.ok && again.architecture.settings.environments).toEqual(['dev', 'uat', 'qa-2', 'prod']);
  });
});

describe('on-premises connectivity (ingestion-paths)', () => {
  const onPrem = { onPremSources: true };
  const ws = (props: PropertyValues = {}): NodeSpec => ['ws', 'databricks-workspace', { vnetInjection: true, onPremConnectivity: 'expressroute', ...props }];
  const warehouse = (props: PropertyValues = {}): NodeSpec => ['wh', 'dbsql-warehouse', { warehouseType: 'classic', federationSource: 'sqlserver', ...props }];
  const base: NodeSpec[] = [['lake', 'adls'], ['uc', 'unity-catalog']];
  const onprem = (a: Architecture) => ({
    passed: finding(a, 'ingestion-paths:onprem'),
    missing: finding(a, 'ingestion-paths:onprem-missing'),
  });

  it('(a) Data Factory with a self-hosted IR passes', () => {
    expect(onprem(design([...base, ['adf', 'adf', { selfHostedIR: true }]], [['adf', 'lake']], onPrem)).passed?.severity).toBe('passed');
  });

  it('(b) Lakeflow Connect with a gateway over private connectivity passes', () => {
    const a = design([...base, ['lc', 'lakeflow-connect', { connector: 'sqlserver', hybridNetwork: true }]], [], onPrem);
    expect(onprem(a).passed?.severity).toBe('passed');
  });

  it('(c) federation on a classic SQL warehouse in a VNet-injected workspace with ExpressRoute passes', () => {
    const r = onprem(design([...base, ws(), warehouse()], [], onPrem));
    expect(r.missing).toBeUndefined();
    expect(r.passed?.what).toContain('Lakehouse Federation over ExpressRoute');
  });

  it('(c) also passes with a Pro warehouse, with classic compute, and over site-to-site VPN', () => {
    expect(onprem(design([...base, ws(), warehouse({ warehouseType: 'pro' })], [], onPrem)).missing).toBeUndefined();
    expect(onprem(design([...base, ws(), ['c', 'databricks-compute', { federationSource: 'sqlserver' }]], [], onPrem)).missing).toBeUndefined();
    expect(onprem(design([...base, ws({ onPremConnectivity: 'vpn' }), warehouse()], [], onPrem)).passed?.what).toContain('site-to-site VPN');
  });

  it('(c) fails on serverless compute, and says why', () => {
    const r = onprem(design([...base, ws(), warehouse({ warehouseType: 'serverless' })], [], onPrem));
    expect(r.missing?.severity).toBe('error');
    expect(r.missing?.what).toContain('runs on serverless compute');
  });

  it('(c) fails when the workspace has no on-premises link, and says why', () => {
    const r = onprem(design([...base, ws({ onPremConnectivity: 'none' }), warehouse()], [], onPrem));
    expect(r.missing?.severity).toBe('error');
    expect(r.missing?.what).toContain('on-premises connectivity: none');
  });

  it('(c) fails without VNet injection or without a workspace', () => {
    expect(onprem(design([...base, ws({ vnetInjection: false }), warehouse()], [], onPrem)).missing?.what).toContain('no VNet injection');
    expect(onprem(design([...base, warehouse()], [], onPrem)).missing?.what).toContain('no Azure Databricks workspace');
  });

  it('checks the workspace drawn as hosting the federation node when there are several', () => {
    const a = design([...base, ['ws-ok', 'databricks-workspace', { vnetInjection: true, onPremConnectivity: 'expressroute' }],
      ['ws-closed', 'databricks-workspace', { vnetInjection: true, onPremConnectivity: 'none' }], ['c', 'databricks-compute', { federationSource: 'sqlserver' }]],
      [['ws-closed', 'c']], onPrem);
    expect(onprem(a).missing?.what).toContain('on-premises connectivity: none');
  });

  it('the error fix lists all three options, including federation', () => {
    const fix = onprem(design(base, [], onPrem)).missing?.fix ?? '';
    expect(fix).toContain('self-hosted integration runtime');
    expect(fix).toContain('Lakeflow Connect');
    expect(fix).toContain('Lakehouse Federation');
  });

  it('a serverless-only design is still rejected', () => {
    const a = design([...base, ws(), ['s', 'serverless-compute']], [['s', 'lake']], onPrem);
    expect(onprem(a).missing?.severity).toBe('error');
  });

  it('old exports without the new props import with safe defaults', () => {
    const a = design([...base, ['ws', 'databricks-workspace', { vnetInjection: true }], ['wh', 'dbsql-warehouse', { warehouseType: 'classic' }]], [], onPrem);
    const json = JSON.parse(toJSON(a, evaluateArchitecture(a)));
    for (const n of json.architecture.nodes) { delete n.props.onPremConnectivity; delete n.props.federationSource; }
    const r = parseArchitectureJSON(JSON.stringify(json));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const props = (id: string) => r.architecture.nodes.find((n) => n.id === id)!.props;
    expect(props('ws').onPremConnectivity).toBe('none');
    expect(props('wh').federationSource).toBe('none');
    expect(onprem(r.architecture).missing?.severity).toBe('error');
  });

  it('prices the on-premises gateway on the workspace', () => {
    const cost = (link: string) => calculateCost(design([ws({ onPremConnectivity: link })])).total;
    expect(cost('none')).toBe(0);
    expect(cost('vpn')).toBeGreaterThan(0);
    expect(cost('expressroute')).toBeGreaterThan(cost('vpn'));
  });
});

describe('ingestion of landed files (ingestion-paths:none)', () => {
  const noIngestion = (a: Architecture) => finding(a, 'ingestion-paths:none');

  it('ADLS → serverless compute → Delta, orchestrated by Lakeflow Jobs, is an ingestion path', () => {
    const a = design([['landing', 'adls'], ['s', 'serverless-compute'], ['delta', 'delta-lake'], ['jobs', 'lakeflow-jobs']],
      [['landing', 's'], ['s', 'delta'], ['jobs', 's']]);
    expect(noIngestion(a)).toBeUndefined();
    expect(finding(a, 'ingestion-paths:files:s')?.severity).toBe('passed');
  });

  it('ADLS → classic compute → ADLS, orchestrated by Lakeflow Jobs, is an ingestion path', () => {
    const a = design([['landing', 'adls'], ['c', 'databricks-compute'], ['lake', 'adls'], ['jobs', 'lakeflow-jobs']],
      [['landing', 'c'], ['c', 'lake'], ['jobs', 'c']]);
    expect(noIngestion(a)).toBeUndefined();
  });

  it('the same path without a Lakeflow job orchestrating it still warns', () => {
    const a = design([['landing', 'adls'], ['s', 'serverless-compute'], ['delta', 'delta-lake']], [['landing', 's'], ['s', 'delta']]);
    expect(noIngestion(a)?.severity).toBe('warning');
  });

  it('compute that only writes (no landed source) still warns', () => {
    const a = design([['s', 'serverless-compute'], ['delta', 'delta-lake'], ['jobs', 'lakeflow-jobs']], [['s', 'delta'], ['jobs', 's']]);
    expect(noIngestion(a)?.severity).toBe('warning');
  });
});
