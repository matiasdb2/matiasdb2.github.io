import type { Architecture, ArchitectureEdge, ArchitectureMode, ArchitectureNode, CostAssumptions } from '../types';
import { requireComponent } from '../data/components';
import { DEFAULT_FREE_PROFILE, getScenario } from '../data/scenarios';
import { defaultProps } from './conditions';

export const DEFAULT_ASSUMPTIONS: CostAssumptions = {
  regionFactor: 1,
  nonProdFactor: 0.35,
  hoursPerMonth: 730,
  priceOverrides: {},
};

let counter = 0;
/** Short, collision-resistant id; deterministic prefix keeps exports readable. */
export function newId(prefix: string): string {
  counter = (counter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}${rand}`;
}

export function createArchitecture(options: {
  mode: ArchitectureMode;
  scenarioId?: string | null;
  name?: string;
  now?: Date;
}): Architecture {
  const scenario = getScenario(options.scenarioId ?? null);
  const now = (options.now ?? new Date()).toISOString();
  return {
    schemaVersion: 1,
    id: newId('arch'),
    name: options.name ?? (scenario ? `${scenario.title} — draft` : 'Untitled architecture'),
    mode: options.mode,
    scenarioId: scenario?.id ?? null,
    nodes: [],
    edges: [],
    // Deliberately not pre-filled from the scenario: choosing environments is a design decision.
    settings: { environments: ['dev', 'prod'] },
    assumptions: { ...DEFAULT_ASSUMPTIONS, priceOverrides: {} },
    profile: { ...DEFAULT_FREE_PROFILE },
    createdAt: now,
    updatedAt: now,
  };
}

export function createNode(type: string, position: { x: number; y: number }, id?: string): ArchitectureNode {
  const def = requireComponent(type);
  return { id: id ?? newId('n'), type, position, props: defaultProps(def) };
}

export function createEdge(source: string, target: string, id?: string): ArchitectureEdge {
  return { id: id ?? newId('e'), source, target };
}

/** Display label for a node: custom label or the component's short name. */
export function nodeLabel(node: ArchitectureNode): string {
  if (node.label && node.label.trim()) return node.label.trim();
  try {
    return requireComponent(node.type).shortName;
  } catch {
    return node.type;
  }
}
