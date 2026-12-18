import type { Architecture, PropertyValues } from '../../types';
import { createArchitecture } from '../../engine/architecture';
import { requireComponent } from '../components';
import { resolveProps } from '../../engine/conditions';

/**
 * A reference lakehouse (manufacturing-style) used by the landing page preview and as
 * a free-mode starting point. Not used to auto-solve guided scenarios.
 */
export function referenceLakehouse(): Architecture {
  const arch = createArchitecture({ mode: 'free', name: 'Reference lakehouse — batch + streaming' });
  const n = (id: string, type: string, x: number, y: number, props: PropertyValues = {}) => ({
    id, type, position: { x, y }, props: resolveProps(requireComponent(type), props),
  });
  arch.nodes = [
    n('adf', 'adf', 0, 0, { selfHostedIR: true, pipelines: 30, runsPerDay: 2, dataMovementGBPerDay: 3000 }),
    n('eh', 'event-hubs', 0, 200, { throughputUnits: 6, eventsPerSecond: 5000, autoInflate: true }),
    n('ss', 'structured-streaming', 260, 200, { latencySeconds: 60 }),
    n('stream', 'databricks-compute', 260, 330, { workloadType: 'streaming', workers: 3, minWorkers: 2, nodeType: 'D4ds_v5', hoursPerDay: 24 }),
    n('batch', 'serverless-compute', 260, 60, { dbuPerHour: 40, hoursPerDay: 3 }),
    n('adls', 'adls', 520, 100, { capacityTB: 120, retentionYears: 7, lifecyclePolicy: true, transactionsMillions: 400 }),
    n('delta', 'delta-lake', 520, 230),
    n('ws', 'databricks-workspace', 260, -120, { vnetInjection: true }),
    n('jobs', 'lakeflow-jobs', 0, -120),
    n('uc', 'unity-catalog', 780, -120),
    n('dbsql', 'dbsql-warehouse', 780, 60, { size: 'S', maxClusters: 2 }),
    n('pbi', 'power-bi', 1040, 60, { creators: 20, viewers: 180, licensing: 'capacity', capacitySku: 'F64' }),
    n('entra', 'entra-id', 780, 330),
    n('kv', 'key-vault', 520, 360),
    n('mon', 'azure-monitor', 1040, 330),
    n('repos', 'devops-repos', 0, 460),
    n('pipes', 'devops-pipelines', 260, 460),
    n('dab', 'asset-bundles', 520, 460),
  ];
  const links: [string, string][] = [
    ['adf', 'adls'], ['adf', 'jobs'], ['jobs', 'batch'], ['eh', 'ss'], ['ss', 'adls'], ['stream', 'ss'],
    ['batch', 'adls'], ['adls', 'delta'], ['delta', 'dbsql'], ['dbsql', 'pbi'], ['ws', 'batch'], ['ws', 'stream'],
    ['uc', 'dbsql'], ['uc', 'adls'], ['entra', 'uc'], ['kv', 'stream'], ['kv', 'adf'], ['batch', 'mon'], ['adf', 'mon'],
    ['repos', 'pipes'], ['pipes', 'dab'], ['dab', 'ws'],
  ];
  arch.edges = links.map(([s, t], i) => ({ id: `ref-e${i}`, source: s, target: t }));
  arch.settings = { environments: ['dev', 'test', 'prod'] };
  arch.profile = { ...arch.profile, streaming: true, onPremSources: true, dataQuality: false, retentionYears: 7, requiredEnvironments: 3 };
  return arch;
}
