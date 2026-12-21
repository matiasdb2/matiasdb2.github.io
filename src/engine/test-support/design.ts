/** Small builders shared by engine tests. Not part of the app bundle. */
import type { Architecture, PropertyValue } from '../../types';
import { createArchitecture, createEdge, createNode } from '../architecture';
import { evaluateArchitecture } from '../evaluate';

/** `undefined` leaves an optional property unset. */
export type NodeSpec = [id: string, type: string, props?: Record<string, PropertyValue | undefined>];

export function design(nodes: NodeSpec[], links: [string, string][] = [], profile: Partial<Architecture['profile']> = {}): Architecture {
  const a = createArchitecture({ mode: 'free', scenarioId: null });
  a.nodes = nodes.map(([id, type, props], i) => {
    const n = createNode(type, { x: i * 220, y: 0 }, id);
    for (const [k, v] of Object.entries(props ?? {})) {
      if (v === undefined) delete n.props[k];
      else n.props[k] = v;
    }
    return n;
  });
  a.edges = links.map(([s, t], i) => createEdge(s, t, `e${i}`));
  a.profile = { ...a.profile, ...profile };
  return a;
}

export const findings = (a: Architecture) => evaluateArchitecture(a).validation.findings;
export const finding = (a: Architecture, id: string) => findings(a).find((f) => f.id === id);
export const ids = (a: Architecture, prefix: string) => findings(a).filter((f) => f.id.startsWith(prefix)).map((f) => `${f.id}=${f.severity}`);
