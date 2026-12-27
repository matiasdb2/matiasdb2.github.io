/** Builders and shared pieces for writing levels. Level files hold the content; this file holds none of it. */
import type { Architecture, PropertyValue } from '../../types';
import type { Goal, StoryCheck, Text } from '../../types/story';
import { createArchitecture, createEdge, createNode } from '../../engine/architecture';

export type NodeSpec = { id: string; type: string; x: number; y: number; label?: string; props?: Record<string, PropertyValue> };

export function build(name: string, nodes: NodeSpec[], links: [string, string][]): Architecture {
  const a = createArchitecture({ mode: 'free', scenarioId: null, name, now: new Date(0) });
  a.id = `story-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  a.nodes = nodes.map(({ id, type, x, y, label, props }) => {
    const n = createNode(type, { x, y }, id);
    if (label) n.label = label;
    Object.assign(n.props, props);
    return n;
  });
  a.edges = links.map(([s, t]) => createEdge(s, t, `${s}->${t}`));
  return a;
}

export const t = (en: string, es: string): Text => ({ en, es });
export const hints = (h1: Text, h2: Text, h3: Text): [Text, Text, Text] => [h1, h2, h3];

export const goal = (g: Goal) => g;

// Sources are preset so networking stays out of the chapter: file servers in the cloud, the shop on SaaS.
export const SFTP = { location: 'cloud', method: 'file-export', authentication: 'key-pair' };
export const SHOP = { location: 'saas', authentication: 'api-key' }; // method left at its default, custom code
export const SHOP_FETCHED = { ...SHOP, method: 'adf' };
export const ADF_DAILY = { pipelines: 1, runsPerDay: 1, activitiesPerRun: 2, dataMovementGBPerDay: 1 };

export const METHODS_MATCH: StoryCheck = { kind: 'no-finding', ruleId: 'sources', atLeast: 'warning' };
export const ADF_ONCE: StoryCheck = { kind: 'setting', types: ['adf'], condition: { prop: 'runsPerDay', lte: 1 }, every: true };
export const COMPUTE_SHORT: StoryCheck = { kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 }, every: true };

/** A continuous job starts again as soon as it ends, and its tasks cannot depend on one another. */
export const JOB_STOPS: StoryCheck = { kind: 'not', check: { kind: 'setting', types: ['lakeflow-jobs'], condition: { prop: 'trigger', eq: 'continuous' } } };

/** Components that read one table and write the next. */
export const STEP_TYPES = ['serverless-compute', 'databricks-compute', 'lakeflow-pipelines'];
/** Continuous mode ignores the hours and runs all day. */
export const STEPS_SHORT: StoryCheck = {
  kind: 'all',
  checks: [
    { kind: 'setting', types: STEP_TYPES, condition: { prop: 'hoursPerDay', lte: 1 }, every: true },
    { kind: 'not', check: { kind: 'setting', types: ['lakeflow-pipelines'], condition: { prop: 'mode', eq: 'continuous' } } },
    JOB_STOPS,
  ],
};

export const SIMPLICITY = { accepted: [], penaltyPerExtra: 10 };
