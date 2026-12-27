import type { Annotation, AnnotationColor, Architecture, ArchitectureEdge, ArchitectureMode, ArchitectureNode, CostAssumptions, ZoneBoundary } from '../types';
import { requireComponent } from '../data/components';
import { DEFAULT_FREE_PROFILE, getScenario } from '../data/scenarios';
import { defaultProps } from './conditions';
import { tr, tx } from '../i18n/site';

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
    schemaVersion: 2,
    id: newId('arch'),
    name: options.name ?? (scenario ? tx`${scenario.title} — draft` : tr('Untitled architecture')),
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
  const props = defaultProps(def);
  // Story-only settings are stored once Story Mode sets them; until then every reader falls back to the default.
  for (const p of def.properties) if (p.scope === 'story') delete props[p.key];
  return { id: id ?? newId('n'), type, position, props };
}

export function createEdge(source: string, target: string, id?: string): ArchitectureEdge {
  return { id: id ?? newId('e'), source, target };
}

/**
 * Where a component added without a drop position goes: the first slot of a 4-wide grid
 * (230 × 130 px, wider and taller than a node) that does not overlap a component already
 * on the canvas. Adding never stacks a new component on an existing one.
 */
export function freeSlot(nodes: Pick<ArchitectureNode, 'position'>[]): { x: number; y: number } {
  const W = 230, H = 130, COLS = 4;
  const taken = (x: number, y: number) => nodes.some((n) => Math.abs(n.position.x - x) < W && Math.abs(n.position.y - y) < H);
  for (let i = 0; ; i++) {
    const x = 60 + (i % COLS) * W;
    const y = 60 + Math.floor(i / COLS) * H;
    if (!taken(x, y)) return { x, y };
  }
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
    ? { id: id ?? newId('z'), kind, position, width: 280, height: 360, color, text: tr('New zone') }
    : { id: id ?? newId('t'), kind, position, width: 200, height: 40, color: 'slate', text: tr('Label'), size: 'md' };
}

/** Sanitises annotations from an import or draft; drops anything malformed. */
/** Boundaries a zone can be labelled with, and how they read on the canvas. */
export const ZONE_BOUNDARY_LABEL: Record<ZoneBoundary, string> = {
  'on-prem': tr('On-premises'),
  'azure-customer': tr('Azure (your network)'),
  'databricks-classic': tr('Databricks classic compute (your VNet)'),
  'databricks-serverless': tr('Databricks serverless (Databricks-managed)'),
  saas: tr('External SaaS'),
  jurisdiction: tr('Data-residency boundary'),
};
export const ZONE_BOUNDARIES = Object.keys(ZONE_BOUNDARY_LABEL) as ZoneBoundary[];

/** Longest note kept on import; longer text is cut and reported, never silently. */
export const ANNOTATION_TEXT_LIMIT = 4000;

export function parseAnnotations(raw: unknown, warnings?: string[]): Annotation[] {
  if (!Array.isArray(raw)) return [];
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  const clip = (text: string, id: string) => {
    if (text.length <= ANNOTATION_TEXT_LIMIT) return text;
    warnings?.push(tx`Note "${id}" was longer than ${ANNOTATION_TEXT_LIMIT} characters and was shortened.`);
    return text.slice(0, ANNOTATION_TEXT_LIMIT);
  };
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
      text: typeof a.text === 'string' ? clip(a.text, a.id) : '',
      ...(a.kind === 'text' ? { size: a.size === 'sm' || a.size === 'lg' ? a.size : 'md' } : {}),
      ...(a.kind === 'zone' && ZONE_BOUNDARIES.includes(a.boundary as ZoneBoundary) ? { boundary: a.boundary } : {}),
    });
  }
  return out;
}
