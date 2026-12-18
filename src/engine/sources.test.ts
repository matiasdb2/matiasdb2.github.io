import { describe, expect, it } from 'vitest';
import type { Architecture, PropertyValues } from '../types';
import { createArchitecture, createEdge, createNode } from './architecture';
import { calculateCost } from './cost-calculator';
import { evaluateArchitecture } from './evaluate';
import { CATEGORY_ORDER, COMPONENTS } from '../data/components';
import { INGESTION_METHODS, SOURCE_SPECS } from '../data/source-catalog';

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

const findings = (a: Architecture) => evaluateArchitecture(a).validation.findings;
const ids = (a: Architecture, prefix = 'sources:') => findings(a).filter((f) => f.id.startsWith(prefix)).map((f) => `${f.severity} ${f.id}`);

const ONPREM_WS: NodeSpec = ['ws', 'databricks-workspace', { vnetInjection: true, onPremConnectivity: 'expressroute' }];

describe('source catalogue', () => {
  it('lists Sources first, every source has a spec, and every method has existing targets', () => {
    expect(CATEGORY_ORDER[0]).toBe('sources');
    const sources = COMPONENTS.filter((c) => c.category === 'sources');
    expect(sources.length).toBeGreaterThanOrEqual(12);
    for (const c of sources) {
      expect(SOURCE_SPECS[c.type], c.type).toBeDefined();
      expect(c.graph).toMatchObject({ acceptsData: false, emitsData: true });
    }
    for (const m of Object.values(INGESTION_METHODS)) for (const t of m.targets) expect(COMPONENTS.some((c) => c.type === t), t).toBe(true);
  });

  it('sources cost nothing themselves', () => {
    const cost = calculateCost(design([['sp', 'source-sharepoint'], ['adf', 'adf']], [['sp', 'adf']]));
    expect(cost.components.find((c) => c.nodeId === 'sp')?.total ?? 0).toBe(0);
  });
});

describe('sources rule', () => {
  it('passes the SharePoint → Data Factory → ADLS → medallion → SQL → Power BI flow', () => {
    const a = design(
      [
        ['sp', 'source-sharepoint', { method: 'adf' }],
        ['adf', 'adf'],
        ['adls', 'adls'],
        ['ws', 'databricks-workspace'],
        ['etl', 'lakeflow-pipelines'],
        ['delta', 'delta-lake'],
        ['sql', 'dbsql-warehouse'],
        ['pbi', 'power-bi'],
      ],
      [['sp', 'adf'], ['adf', 'adls'], ['adls', 'etl'], ['ws', 'etl'], ['etl', 'delta'], ['delta', 'sql'], ['sql', 'pbi']],
    );
    expect(ids(a)).toEqual(['passed sources:ok:sp']);
    expect(findings(a).find((f) => f.id === 'ingestion-paths:none')).toBeUndefined();
  });

  it('flags a source nobody reads, without a duplicate orphan warning', () => {
    const a = design([['sp', 'source-sharepoint'], ['adls', 'adls']]);
    expect(ids(a)).toEqual(['warning sources:unconnected:sp']);
    expect(findings(a).find((f) => f.id === 'graph-hygiene:orphan:sp')).toBeUndefined();
  });

  it('flags a method that does not match the connection and suggests the matching method', () => {
    const a = design([['sp', 'source-sharepoint', { method: 'lakeflow-connect' }], ['adf', 'adf'], ['adls', 'adls']], [['sp', 'adf'], ['adf', 'adls']]);
    const f = findings(a).find((x) => x.id === 'sources:method:sp');
    expect(f?.severity).toBe('warning');
    expect(f?.fix).toContain('Azure Data Factory copy');
  });

  it('checks that Lakeflow Connect uses the source connector, and notes Beta connectors in production', () => {
    const base: NodeSpec[] = [['ora', 'source-oracle', { method: 'lakeflow-connect', location: 'cloud' }], ['ws', 'databricks-workspace'], ['uc', 'unity-catalog']];
    const wrong = design([...base, ['lfc', 'lakeflow-connect', { connector: 'sqlserver' }]], [['ora', 'lfc']], { production: true });
    expect(ids(wrong)).toContain('warning sources:connector:ora');
    const right = design([...base, ['lfc', 'lakeflow-connect', { connector: 'oracle' }]], [['ora', 'lfc']], { production: true });
    expect(ids(right)).toEqual(['recommendation sources:beta:ora', 'passed sources:ok:ora']);
  });

  it('on-prem source through ADF needs a self-hosted IR', () => {
    const links: [string, string][] = [['sql', 'adf']];
    const fail = design([['sql', 'source-sqlserver', { method: 'adf' }], ['adf', 'adf']], links);
    const f = findings(fail).find((x) => x.id === 'sources:onprem:sql');
    expect(f?.severity).toBe('error');
    expect(f?.fix).toContain('Source exports files to ADLS');
    const pass = design([['sql', 'source-sqlserver', { method: 'adf' }], ['adf', 'adf', { selfHostedIR: true }]], links);
    expect(ids(pass)).toEqual(['passed sources:ok:sql']);
  });

  it('on-prem federation passes from a classic warehouse in a connected workspace, and fails on serverless', () => {
    const links: [string, string][] = [['sql', 'wh']];
    const classic = design([['sql', 'source-sqlserver', { method: 'federation' }], ONPREM_WS, ['wh', 'dbsql-warehouse', { warehouseType: 'pro', federationSource: 'sqlserver' }]], links);
    expect(ids(classic)).toEqual(['passed sources:ok:sql']);
    expect(findings(classic).find((x) => x.id === 'sources:ok:sql')?.what).toContain('ExpressRoute');
    const serverless = design([['sql', 'source-sqlserver', { method: 'federation' }], ONPREM_WS, ['wh', 'dbsql-warehouse', { warehouseType: 'serverless', federationSource: 'sqlserver' }]], links);
    expect(ids(serverless)).toEqual(['error sources:onprem:sql']);
  });

  it('warns when the warehouse is federated to a different source type', () => {
    const a = design([['snow', 'source-snowflake', { method: 'federation' }], ['wh', 'dbsql-warehouse', { federationSource: 'sqlserver' }]], [['snow', 'wh']]);
    expect(ids(a)).toEqual(['warning sources:federation:snow']);
  });

  it('on-prem sources that push files to ADLS need no inbound route', () => {
    const a = design([['sap', 'source-sap', { method: 'file-export' }], ['adls', 'adls']], [['sap', 'adls']]);
    expect(ids(a)).toEqual(['passed sources:ok:sap']);
  });

  it('SAP BDC shares into Delta Lake', () => {
    const a = design([['sap', 'source-sap'], ['delta', 'delta-lake']], [['sap', 'delta']]);
    expect(ids(a)).toEqual(['passed sources:ok:sap']);
  });

  it('on-prem source nodes replace the profile-level on-prem check', () => {
    const a = design([['sql', 'source-sqlserver', { method: 'adf' }], ['adf', 'adf'], ['adls', 'adls']], [['sql', 'adf'], ['adf', 'adls']], { onPremSources: true });
    expect(findings(a).find((x) => x.id === 'ingestion-paths:onprem-missing')).toBeUndefined();
    expect(ids(a)).toEqual(['error sources:onprem:sql']);
  });
});
