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
  // Lanes: DevOps (top) · streaming · platform · batch/serving spine · orchestration & monitoring.
  const COL = 280;
  const ROW = 140;
  const n = (id: string, type: string, x: number, y: number, props: PropertyValues = {}) => ({
    id, type, position: { x, y }, props: resolveProps(requireComponent(type), props),
  });
  arch.nodes = [
    n('adf', 'adf', 0 * COL, 3 * ROW, { selfHostedIR: true, pipelines: 30, runsPerDay: 2, dataMovementGBPerDay: 3000 }),
    n('eh', 'event-hubs', 0 * COL, 1 * ROW, { throughputUnits: 6, eventsPerSecond: 5000, autoInflate: true }),
    n('ss', 'structured-streaming', 1 * COL, 1 * ROW, { latencySeconds: 60 }),
    n('stream', 'databricks-compute', 1 * COL, 2 * ROW, { workloadType: 'streaming', workers: 3, minWorkers: 2, nodeType: 'D4ds_v5', hoursPerDay: 24 }),
    n('batch', 'serverless-compute', 1 * COL, 4 * ROW, { dbuPerHour: 40, hoursPerDay: 3 }),
    n('adls', 'adls', 2 * COL, 3 * ROW, { capacityTB: 120, retentionYears: 7, lifecyclePolicy: true, transactionsMillions: 400 }),
    n('delta', 'delta-lake', 3 * COL, 3 * ROW),
    n('ws', 'databricks-workspace', 2 * COL, 2 * ROW, { vnetInjection: true }),
    n('jobs', 'lakeflow-jobs', 0 * COL, 4 * ROW),
    n('uc', 'unity-catalog', 3 * COL, 1 * ROW),
    n('dbsql', 'dbsql-warehouse', 4 * COL, 3 * ROW, { size: 'S', maxClusters: 2 }),
    n('pbi', 'power-bi', 5 * COL, 3 * ROW, { creators: 20, viewers: 180, licensing: 'capacity', capacitySku: 'F64' }),
    n('entra', 'entra-id', 4 * COL, 1 * ROW),
    n('kv', 'key-vault', 0 * COL, 2 * ROW),
    n('mon', 'azure-monitor', 3 * COL, 4 * ROW),
    n('repos', 'devops-repos', 0 * COL, 0 * ROW),
    n('pipes', 'devops-pipelines', 1 * COL, 0 * ROW),
    n('dab', 'asset-bundles', 2 * COL, 0 * ROW),
  ];
  const links: [string, string][] = [
    ['adf', 'adls'], ['adf', 'jobs'], ['jobs', 'batch'], ['eh', 'ss'], ['ss', 'adls'], ['stream', 'ss'], ['stream', 'adls'],
    ['batch', 'adls'], ['adls', 'delta'], ['delta', 'dbsql'], ['dbsql', 'pbi'], ['ws', 'batch'], ['ws', 'stream'],
    ['uc', 'dbsql'], ['uc', 'adls'], ['entra', 'uc'], ['kv', 'stream'], ['kv', 'adf'], ['batch', 'mon'], ['adf', 'mon'],
    ['repos', 'pipes'], ['pipes', 'dab'], ['dab', 'ws'],
  ];
  arch.edges = links.map(([s, t], i) => ({ id: `ref-e${i}`, source: s, target: t }));
  arch.settings = { environments: ['dev', 'test', 'prod'] };
  arch.profile = { ...arch.profile, streaming: true, onPremSources: true, dataQuality: false, retentionYears: 7, requiredEnvironments: 3 };
  return arch;
}
