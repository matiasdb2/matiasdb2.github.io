import type { Architecture, CostReport, PropertyCondition, RequirementCheck, RequirementResult, Scenario } from '../types';
import { CAPABILITY_LABELS } from '../data/capabilities';
import { evaluateCondition } from './conditions';
import type { ArchitectureGraph } from './dependency-engine';

export interface CheckOutcome {
  met: boolean;
  detail: string;
}

/** Human-readable rendering of a property condition, e.g. "retentionYears ≥ 7". */
export function conditionText(c: PropertyCondition): string {
  if ('all' in c) return c.all.map(conditionText).join(' and ');
  if ('any' in c) return `(${c.any.map(conditionText).join(' or ')})`;
  if ('eq' in c) return `${c.prop} = ${String(c.eq)}`;
  if ('neq' in c) return `${c.prop} ≠ ${String(c.neq)}`;
  if ('in' in c) return `${c.prop} ∈ {${c.in.map(String).join(', ')}}`;
  if ('gte' in c) return `${c.prop} ≥ ${c.gte}`;
  return `${c.prop} ≤ ${c.lte}`;
}

function describeCondition(check: Extract<RequirementCheck, { type: 'property' | 'every-property' }>): string {
  return conditionText(check.condition);
}

/** Evaluates one declarative requirement check. Pure. */
export function evaluateCheck(
  check: RequirementCheck,
  ctx: { graph: ArchitectureGraph; arch: Architecture; cost: CostReport },
): CheckOutcome {
  const { graph, arch, cost } = ctx;
  switch (check.type) {
    case 'capability': {
      const providers = graph.withCapability(check.capability);
      return providers.length
        ? { met: true, detail: `${CAPABILITY_LABELS[check.capability]} provided by ${providers.map((p) => p.label).join(', ')}` }
        : { met: false, detail: `Nothing provides ${CAPABILITY_LABELS[check.capability]}` };
    }
    case 'path': {
      const path = graph.findDataPath(check.from, check.to);
      if (path) return { met: true, detail: `Data path: ${path.map((p) => p.label).join(' → ')}` };
      const hasFrom = graph.has(check.from);
      const hasTo = graph.has(check.to);
      if (!hasFrom) return { met: false, detail: `No component provides ${CAPABILITY_LABELS[check.from]}` };
      if (!hasTo) return { met: false, detail: `No component provides ${CAPABILITY_LABELS[check.to]}` };
      return { met: false, detail: `No connected data path from ${CAPABILITY_LABELS[check.from]} to ${CAPABILITY_LABELS[check.to]}` };
    }
    case 'property': {
      const providers = graph.withCapability(check.capability);
      if (!providers.length) return { met: false, detail: `Nothing provides ${CAPABILITY_LABELS[check.capability]}` };
      const ok = providers.find((p) => evaluateCondition(check.condition, p.props));
      return ok
        ? { met: true, detail: `${ok.label} is configured with ${describeCondition(check)}` }
        : { met: false, detail: `${providers.map((p) => p.label).join(', ')} not configured with ${describeCondition(check)}` };
    }
    case 'every-property': {
      const providers = graph.withCapability(check.capability);
      if (!providers.length) return { met: false, detail: `Nothing provides ${CAPABILITY_LABELS[check.capability]}` };
      const bad = providers.filter((p) => !evaluateCondition(check.condition, p.props));
      return bad.length
        ? { met: false, detail: `${bad.map((p) => p.label).join(', ')} not configured with ${describeCondition(check)}` }
        : { met: true, detail: `All ${CAPABILITY_LABELS[check.capability]} components configured with ${describeCondition(check)}` };
    }
    case 'environments': {
      const n = new Set(arch.settings.environments).size;
      return n >= check.min
        ? { met: true, detail: `${n} environments declared (${arch.settings.environments.join(', ')})` }
        : { met: false, detail: `${n} environment${n === 1 ? '' : 's'} declared; ${check.min} required` };
    }
    case 'budget': {
      if (cost.budget === null) return { met: true, detail: 'No budget defined' };
      const pct = Math.round((cost.utilization ?? 0) * 100);
      return cost.total <= cost.budget
        ? { met: true, detail: `Estimated ${pct}% of budget` }
        : { met: false, detail: `Estimated ${pct}% of budget — over by ${formatUSD(cost.total - cost.budget)}` };
    }
    case 'all': {
      const outcomes = check.checks.map((c) => evaluateCheck(c, ctx));
      const failed = outcomes.filter((o) => !o.met);
      return failed.length ? { met: false, detail: failed.map((o) => o.detail).join('; ') } : { met: true, detail: outcomes.map((o) => o.detail).join('; ') };
    }
    case 'any': {
      const outcomes = check.checks.map((c) => evaluateCheck(c, ctx));
      const ok = outcomes.find((o) => o.met);
      return ok ? { met: true, detail: ok.detail } : { met: false, detail: `None of: ${outcomes.map((o) => o.detail).join(' / ')}` };
    }
  }
}

export function evaluateRequirements(
  scenario: Scenario | undefined,
  ctx: { graph: ArchitectureGraph; arch: Architecture; cost: CostReport },
): RequirementResult[] {
  if (!scenario) return [];
  return scenario.requirements.map((r) => {
    const outcome = evaluateCheck(r.check, ctx);
    return { id: r.id, title: r.title, priority: r.priority, kind: r.kind, met: outcome.met, detail: outcome.detail };
  });
}

export function formatUSD(n: number): string {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
}
