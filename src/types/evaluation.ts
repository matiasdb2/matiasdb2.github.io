import type { ComponentCategory } from './architecture';

/**
 * `unknown` means "decision needed": the design does not say enough for the check to pass
 * or fail (e.g. no authentication method chosen). It never counts as a pass, is left out
 * of the score and lowers the assessment coverage instead.
 */
export type Severity = 'error' | 'warning' | 'recommendation' | 'unknown' | 'passed';

/** A link to authoritative documentation backing a finding. */
export interface DocLink {
  label: string;
  url: string;
}

/** Scorecard dimensions. Every finding contributes to exactly one. */
export type ScoreDimension =
  | 'requirements'
  | 'scalability'
  | 'security'
  | 'operations'
  | 'cost'
  | 'maintainability'
  | 'cicd';

export interface Finding {
  /** Stable id: `${ruleId}:${discriminator}`. */
  id: string;
  ruleId: string;
  severity: Severity;
  dimension: ScoreDimension;
  title: string;
  /** What is wrong or missing (or, for passed checks, what is satisfied). */
  what: string;
  /** Why it matters. */
  why: string;
  /** How to fix it. */
  fix?: string;
  /** Component types that could resolve the finding. */
  suggestedComponents?: string[];
  /** Nodes the finding is about (for highlighting on the canvas). */
  nodeIds?: string[];
  /** Tags used to resolve which scenario requirements are affected. */
  tags: string[];
  /** Filled by the validator from the active scenario. */
  affectedRequirements?: { id: string; title: string }[];
  /** Relative importance inside its dimension (default 1). */
  weight?: number;
  /** Facts from the design that produced the result (nodes, properties, workload settings). */
  evidence?: string[];
  /** What the engine had to assume because the design leaves it open. */
  assumption?: string;
  /** Hard requirement from the brief/workload, or a best-practice recommendation. */
  basis?: 'requirement' | 'best-practice';
  /** Authoritative documentation for the topic. */
  docs?: DocLink[];
}

export interface RequirementResult {
  id: string;
  title: string;
  priority: 'must' | 'should' | 'could';
  kind: string;
  met: boolean;
  /** Human-readable explanation of the evaluation. */
  detail: string;
}

export interface ValidationReport {
  findings: Finding[];
  requirements: RequirementResult[];
  counts: Record<Severity, number>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Cost
// ─────────────────────────────────────────────────────────────────────────────

export interface CostLine {
  label: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  monthly: number;
}

export interface ComponentCost {
  nodeId: string;
  type: string;
  name: string;
  category: ComponentCategory;
  /** Production-environment monthly cost. */
  production: number;
  /** Additional cost for non-production environments. */
  nonProduction: number;
  total: number;
  lines: CostLine[];
  notes: string[];
  /** True when the service is billed elsewhere (e.g. runs on Databricks compute). */
  includedElsewhere: boolean;
  /** Set when an essential usage input is missing and the figure understates the cost. */
  incomplete?: string;
}

export interface CostReport {
  currency: 'USD';
  total: number;
  production: number;
  nonProduction: number;
  components: ComponentCost[];
  byCategory: { category: ComponentCategory; total: number }[];
  budget: number | null;
  remaining: number | null;
  utilization: number | null;
  topDrivers: ComponentCost[];
  /** Components whose estimate is missing an essential usage input. */
  incomplete: string[];
  /** Plain-language assumptions that shaped the estimate. */
  assumptions: string[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Score
// ─────────────────────────────────────────────────────────────────────────────

export interface DimensionScore {
  dimension: ScoreDimension;
  label: string;
  /** 0–100, or null when nothing in the design is relevant to the dimension yet. */
  score: number | null;
  weight: number;
  explanation: string;
  passed: number;
  issues: number;
}

export interface ScoreCap {
  limit: number;
  reason: string;
}

/** How much of the assessment rests on decisions the design actually makes. */
export interface AssessmentCoverage {
  /** Checks with a definite result (pass, recommendation, warning or error). */
  decided: number;
  /** Checks waiting on a decision (`unknown`). */
  unknown: number;
  confidence: 'high' | 'medium' | 'low';
}

export interface Scorecard {
  overall: number;
  /** Score before caps were applied. */
  uncapped: number;
  grade: 'Production-ready' | 'Solid' | 'Needs work' | 'Not viable' | 'Not started';
  dimensions: DimensionScore[];
  caps: ScoreCap[];
  strengths: string[];
  risks: string[];
  failedRequirements: string[];
  improvements: string[];
  method: string[];
  coverage: AssessmentCoverage;
}
