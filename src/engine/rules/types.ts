import type {
  Architecture,
  CostReport,
  Finding,
  Scenario,
  ScoreDimension,
  Severity,
  WorkloadProfile,
} from '../../types';
import type { ArchitectureGraph } from '../dependency-engine';
import type { PriceFn } from '../cost-calculator';

export interface RuleContext {
  arch: Architecture;
  scenario: Scenario | undefined;
  profile: WorkloadProfile;
  graph: ArchitectureGraph;
  cost: CostReport;
  price: PriceFn;
}

/**
 * A validation rule. Rules are pure functions of the context, return zero or more
 * findings (including 'passed' checks) and never reference a specific scenario:
 * scenario-specific behaviour comes from the workload profile.
 */
export interface ValidationRule {
  id: string;
  title: string;
  description: string;
  run(ctx: RuleContext): Finding[];
}

export interface FindingInput {
  title: string;
  what: string;
  why: string;
  fix?: string;
  suggestedComponents?: string[];
  nodeIds?: string[];
  tags: string[];
  weight?: number;
  evidence?: string[];
  assumption?: string;
  basis?: 'requirement' | 'best-practice';
  docs?: { label: string; url: string }[];
}

export function makeFinding(
  ruleId: string,
  key: string,
  severity: Severity,
  dimension: ScoreDimension,
  input: FindingInput,
): Finding {
  return { id: `${ruleId}:${key}`, ruleId, severity, dimension, ...input };
}

/** Escalates severity when the workload profile makes an issue critical. */
export function escalate(condition: boolean, base: Severity, escalated: Severity): Severity {
  return condition ? escalated : base;
}
