import type { ComponentCategory } from './architecture';

export type Severity = 'error' | 'warning' | 'recommendation' | 'passed';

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
}
