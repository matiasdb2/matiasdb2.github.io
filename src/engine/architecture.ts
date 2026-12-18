import type { Annotation, AnnotationColor, Architecture, ArchitectureEdge, ArchitectureMode, ArchitectureNode, CostAssumptions } from '../types';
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

export const ANNOTATION_COLORS: AnnotationColor[] = ['blue', 'orange', 'green', 'purple', 'yellow', 'pink', 'slate'];

export function createAnnotation(kind: Annotation['kind'], position: { x: number; y: number }, color: AnnotationColor = 'blue', id?: string): Annotation {
  return kind === 'zone'
    ? { id: id ?? newId('z'), kind, position, width: 280, height: 360, color, text: 'New zone' }
    : { id: id ?? newId('t'), kind, position, width: 200, height: 40, color: 'slate', text: 'Label', size: 'md' };
}

/** Sanitises annotations from an import or draft; drops anything malformed. */
export function parseAnnotations(raw: unknown): Annotation[] {
  if (!Array.isArray(raw)) return [];
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const out: Annotation[] = [];
  for (const a of raw as Partial<Annotation>[]) {
    if (!a || typeof a.id !== 'string' || (a.kind !== 'zone' && a.kind !== 'text')) continue;
    out.push({
      id: a.id,
      kind: a.kind,
      position: { x: num(a.position?.x, 0), y: num(a.position?.y, 0) },
      width: Math.max(40, num(a.width, a.kind === 'zone' ? 280 : 200)),
      height: Math.max(24, num(a.height, a.kind === 'zone' ? 360 : 40)),
      color: ANNOTATION_COLORS.includes(a.color as AnnotationColor) ? (a.color as AnnotationColor) : 'slate',
      text: typeof a.text === 'string' ? a.text.slice(0, 200) : '',
      ...(a.kind === 'text' ? { size: a.size === 'sm' || a.size === 'lg' ? a.size : 'md' } : {}),
    });
  }
  return out;
}
