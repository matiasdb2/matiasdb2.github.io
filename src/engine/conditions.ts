import type {
  CapabilityGrant,
  Capability,
  ComponentDefinition,
  PropertyCondition,
  PropertyValues,
} from '../types';

/** Evaluates a declarative property condition against a node's (resolved) properties. */
export function evaluateCondition(condition: PropertyCondition, props: PropertyValues): boolean {
  if ('all' in condition) return condition.all.every((c) => evaluateCondition(c, props));
  if ('any' in condition) return condition.any.some((c) => evaluateCondition(c, props));
  const value = props[condition.prop];
  if ('eq' in condition) return value === condition.eq;
  if ('neq' in condition) return value !== condition.neq;
  if ('in' in condition) return condition.in.includes(value);
  if ('gte' in condition) return typeof value === 'number' && value >= condition.gte;
  if ('lte' in condition) return typeof value === 'number' && value <= condition.lte;
  return false;
}

/** Default property values for a component definition. */
export function defaultProps(def: ComponentDefinition): PropertyValues {
  const out: PropertyValues = {};
  for (const p of def.properties) if (!(p.type === 'number' && p.optional)) out[p.key] = p.default;
  return out;
}

/**
 * Merges stored properties over defaults and drops values of the wrong type, so imported
 * or older architectures always evaluate against a complete, well-typed property set.
 */
export function resolveProps(def: ComponentDefinition, stored: PropertyValues | undefined): PropertyValues {
  const out = defaultProps(def);
  if (!stored) return out;
  for (const p of def.properties) {
    const v = stored[p.key];
    if (v === undefined) continue;
    if (p.type === 'number' && typeof v === 'number' && Number.isFinite(v)) {
      let n = v;
      if (p.min !== undefined) n = Math.max(p.min, n);
      if (p.max !== undefined) n = Math.min(p.max, n);
      out[p.key] = n;
    } else if (p.type === 'boolean' && typeof v === 'boolean') {
      out[p.key] = v;
    } else if (p.type === 'select' && typeof v === 'string' && p.options.some((o) => o.value === v)) {
      out[p.key] = v;
    }
  }
  return out;
}

/** Capabilities a node provides given its current configuration. */
export function resolveCapabilities(def: ComponentDefinition, props: PropertyValues): Set<Capability> {
  const caps = new Set<Capability>();
  for (const grant of def.capabilities as CapabilityGrant[]) {
    if (typeof grant === 'string') caps.add(grant);
    else if (evaluateCondition(grant.when, props)) caps.add(grant.capability);
  }
  return caps;
}
