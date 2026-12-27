import type { Architecture, ComponentDefinition, CostReport, EnterpriseNote, PropertyCondition, RequirementCheck, RequirementResult, Scenario } from '../types';
import { CAPABILITY_LABELS } from '../data/capabilities';
import { ENTERPRISE_NOTES } from '../data/scenarios/enterprise-notes';
import { evaluateCondition } from './conditions';
import type { ArchitectureGraph } from './dependency-engine';
import { summarizeEnvironments } from './environments';
import { formatUSD, plural, tr, tx } from '../i18n/site';

export { formatUSD, plural };

export interface CheckOutcome {
  met: boolean;
  detail: string;
}

/** Renders a condition in plain language, using the component's property labels when known. */
export function conditionText(c: PropertyCondition, def?: ComponentDefinition): string {
  if ('all' in c) return c.all.map((x) => conditionText(x, def)).join(tr(' and '));
  if ('any' in c) return `(${c.any.map((x) => conditionText(x, def)).join(tr(' or '))})`;
  const prop = def?.properties.find((p) => p.key === c.prop);
  const label = prop?.label ?? c.prop;
  const unit = prop && 'unit' in prop && prop.unit ? ` ${prop.unit}` : '';
  const value = (v: unknown) => (prop?.type === 'select' ? prop.options.find((o) => o.value === v)?.label.split(' — ')[0] ?? String(v) : String(v));
  if ('eq' in c) return prop?.type === 'boolean' ? `${label} ${c.eq ? tr('enabled') : tr('disabled')}` : `${label}: ${value(c.eq)}`;
  if ('neq' in c) return prop?.type === 'boolean' ? `${label} ${c.neq ? tr('disabled') : tr('enabled')}` : tx`${label} not ${value(c.neq)}`;
  if ('in' in c) return `${label}: ${c.in.map(value).join(tr(' or '))}`;
  if ('gte' in c) return `${label} ≥ ${c.gte}${unit}`;
  return `${label} ≤ ${c.lte}${unit}`;
}

function describeCondition(check: Extract<RequirementCheck, { type: 'property' | 'every-property' }>, def?: ComponentDefinition): string {
  return conditionText(check.condition, def);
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
        ? { met: true, detail: tx`${CAPABILITY_LABELS[check.capability]} provided by ${providers.map((p) => p.label).join(', ')}` }
        : { met: false, detail: tx`Nothing provides ${CAPABILITY_LABELS[check.capability]}` };
    }
    case 'path': {
      const path = graph.findDataPath(check.from, check.to);
      if (path) return { met: true, detail: tx`Data path: ${path.map((p) => p.label).join(' → ')}` };
      const hasFrom = graph.has(check.from);
      const hasTo = graph.has(check.to);
      if (!hasFrom) return { met: false, detail: tx`No component provides ${CAPABILITY_LABELS[check.from]}` };
      if (!hasTo) return { met: false, detail: tx`No component provides ${CAPABILITY_LABELS[check.to]}` };
      return { met: false, detail: tx`No connected data path from ${CAPABILITY_LABELS[check.from]} to ${CAPABILITY_LABELS[check.to]}` };
    }
    case 'property': {
      const providers = graph.withCapability(check.capability);
      if (!providers.length) return { met: false, detail: tx`Nothing provides ${CAPABILITY_LABELS[check.capability]}` };
      const ok = providers.find((p) => evaluateCondition(check.condition, p.props));
      return ok
        ? { met: true, detail: tx`${ok.label} is configured with ${describeCondition(check, ok.def)}` }
        : { met: false, detail: tx`${providers.map((p) => p.label).join(', ')} needs ${describeCondition(check, providers[0].def)}` };
    }
    case 'every-property': {
      const providers = graph.withCapability(check.capability);
      if (!providers.length) return { met: false, detail: tx`Nothing provides ${CAPABILITY_LABELS[check.capability]}` };
      const bad = providers.filter((p) => !evaluateCondition(check.condition, p.props));
      return bad.length
        ? { met: false, detail: tx`${bad.map((p) => p.label).join(', ')} needs ${describeCondition(check, bad[0].def)}` }
        : { met: true, detail: tx`All ${CAPABILITY_LABELS[check.capability]} components configured with ${describeCondition(check, providers[0].def)}` };
    }
    case 'environments': {
      const { count: n, names } = summarizeEnvironments(arch.settings.environments);
      return n >= check.min
        ? { met: true, detail: tx`${plural(n, 'environment')} declared (${names.join(', ')})` }
        : { met: false, detail: tx`${plural(n, 'environment')} declared; ${check.min} required` };
    }
    case 'budget': {
      if (cost.budget === null) return { met: true, detail: tr('No budget defined') };
      const pct = Math.round((cost.utilization ?? 0) * 100);
      return cost.total <= cost.budget
        ? { met: true, detail: tx`Estimated ${pct}% of budget` }
        : { met: false, detail: tx`Estimated ${pct}% of budget — over by ${formatUSD(cost.total - cost.budget)}` };
    }
    case 'all': {
      const outcomes = check.checks.map((c) => evaluateCheck(c, ctx));
      const failed = outcomes.filter((o) => !o.met);
      return failed.length ? { met: false, detail: failed.map((o) => o.detail).join('; ') } : { met: true, detail: outcomes.map((o) => o.detail).join('; ') };
    }
    case 'any': {
      const outcomes = check.checks.map((c) => evaluateCheck(c, ctx));
      const ok = outcomes.find((o) => o.met);
      return ok ? { met: true, detail: ok.detail } : { met: false, detail: tx`None of: ${outcomes.map((o) => o.detail).join(' / ')}` };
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

/** Enterprise notes the design does not yet cover, shown once the scenario is complete. */
export function enterpriseGaps(
  scenario: Scenario,
  ctx: { graph: ArchitectureGraph; arch: Architecture; cost: CostReport },
): EnterpriseNote[] {
  return (scenario.enterpriseNotes ?? ENTERPRISE_NOTES).filter((n) => !evaluateCheck(n.presentWhen, ctx).met);
}
