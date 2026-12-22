import type { ComponentCategory, ComponentDefinition } from '../../types';
import { sourceComponents } from './sources';
import { ingestionComponents } from './ingestion';
import { storageComponents } from './storage';
import { processingComponents, orchestrationComponents } from './processing';
import { governanceComponents, securityComponents } from './governance-security';
import { devopsComponents } from './devops';
import { networkComponents } from './network';
import { analyticsComponents, aiComponents } from './analytics-ai';
import { COMPONENT_ALIASES } from './aliases';

/**
 * The component catalogue. To add a component, create a ComponentDefinition in the
 * file for its category and it becomes available to the library, the validator,
 * the cost calculator (via its pricingKey) and the exporters automatically.
 * Search aliases live in `aliases.ts` and are merged in here.
 */
export const COMPONENTS: ComponentDefinition[] = [
  ...sourceComponents,
  ...ingestionComponents,
  ...storageComponents,
  ...processingComponents,
  ...orchestrationComponents,
  ...governanceComponents,
  ...securityComponents,
  ...networkComponents,
  ...devopsComponents,
  ...analyticsComponents,
  ...aiComponents,
].map((c) => (COMPONENT_ALIASES[c.type] ? { ...c, aliases: COMPONENT_ALIASES[c.type] } : c));

const byType = new Map(COMPONENTS.map((c) => [c.type, c]));

export function getComponent(type: string): ComponentDefinition | undefined {
  return byType.get(type);
}

export function requireComponent(type: string): ComponentDefinition {
  const def = byType.get(type);
  if (!def) throw new Error(`Unknown component type: ${type}`);
  return def;
}

export const CATEGORY_ORDER: ComponentCategory[] = [
  'sources',
  'ingestion',
  'storage',
  'processing',
  'orchestration',
  'governance',
  'security',
  'network',
  'devops',
  'analytics',
  'ai',
];

export const CATEGORY_LABELS: Record<ComponentCategory, string> = {
  sources: 'Sources',
  ingestion: 'Ingestion',
  storage: 'Storage',
  processing: 'Processing',
  orchestration: 'Orchestration',
  governance: 'Governance',
  security: 'Security',
  network: 'Networking',
  devops: 'DevOps',
  analytics: 'Analytics',
  ai: 'AI & Machine Learning',
};

/** Components listed under a library category (primary or secondary). */
export function componentsInCategory(category: ComponentCategory): ComponentDefinition[] {
  return COMPONENTS.filter((c) => c.category === category || c.secondaryCategories?.includes(category));
}

/**
 * Search over what a learner would type: name, short name, former name, aliases, tagline,
 * category and use cases. Every word must match, so "store files" narrows rather than widens.
 */
export function matchesComponentQuery(def: ComponentDefinition, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay = [def.name, def.shortName, def.formerly ?? '', def.tagline, CATEGORY_LABELS[def.category], ...(def.aliases ?? []), ...def.useCases].join(' ').toLowerCase();
  return q.split(/\s+/).every((word) => hay.includes(word));
}
