import type { Capability, ComponentCategory, PropertyCondition, WorkloadProfile } from './architecture';

/**
 * A requirement check is a small, serializable expression the requirement evaluator
 * understands. Scenarios are pure data: adding one never requires touching engine code.
 */
export type RequirementCheck =
  /** Some node in the design provides the capability. */
  | { type: 'capability'; capability: Capability }
  /** A directed path exists from a node providing `from` to a node providing `to`. */
  | { type: 'path'; from: Capability; to: Capability }
  /** Some node providing `capability` has properties satisfying `condition`. */
  | { type: 'property'; capability: Capability; condition: PropertyCondition }
  /** Every node providing `capability` satisfies `condition` (and at least one exists). */
  | { type: 'every-property'; capability: Capability; condition: PropertyCondition }
  /** The design declares at least `min` environments. */
  | { type: 'environments'; min: number }
  /** Estimated monthly cost does not exceed the scenario budget. */
  | { type: 'budget' }
  | { type: 'all'; checks: RequirementCheck[] }
  | { type: 'any'; checks: RequirementCheck[] };

export type RequirementKind = 'functional' | 'non-functional' | 'security' | 'operational';
export type RequirementPriority = 'must' | 'should' | 'could';

export interface ScenarioRequirement {
  id: string;
  title: string;
  description: string;
  kind: RequirementKind;
  priority: RequirementPriority;
  check: RequirementCheck;
  /** Tags link validation-rule findings back to the requirements they affect. */
  tags: string[];
  /** Guided-mode coaching: why this matters, framed without giving away the answer. */
  guidance: string;
  /** Component categories worth exploring for this requirement (guided-mode hint, level 1). */
  exploreCategories: ComponentCategory[];
  /** Candidate component types with trade-off notes (guided-mode hint, level 2). */
  candidates: { type: string; note: string }[];
}

/** Easy: ELT only, no networking. Medium: several sources, environments, operations. Hard: regulated, private, resilient. */
export type ScenarioDifficulty = 'Easy' | 'Medium' | 'Hard';

/**
 * Shown once every requirement is met: what an enterprise version would add. A note is listed only
 * while `presentWhen` fails for the design, so it names what the student's architecture leaves out.
 */
export interface EnterpriseNote {
  id: string;
  title: string;
  note: string;
  presentWhen: RequirementCheck;
}

/** One row of a scenario's data-boundary table: whether a kind of data may leave the datacentre. */
export interface DataBoundaryRule {
  data: string;
  /** `stays`: must not leave. `may-cross`: allowed, possibly under a condition. `unknown`: not decided yet. */
  status: 'stays' | 'may-cross' | 'unknown';
  note: string;
}

export interface Scenario {
  id: string;
  title: string;
  industry: string;
  summary: string;
  difficulty: ScenarioDifficulty;
  context: string;
  existingInfrastructure: string[];
  objectives: string[];
  functionalRequirements: string[];
  nonFunctionalRequirements: string[];
  constraints: string[];
  budget: { monthlyUSD: number; note: string };
  workloads: string[];
  dataVolumes: { label: string; value: string }[];
  securityGovernance: string[];
  /** What may cross the datacentre boundary, by kind of data. Shown on the brief page. */
  dataBoundary?: DataBoundaryRule[];
  successCriteria: string[];
  /** Workload profile consumed by generic validation rules. */
  profile: WorkloadProfile;
  requirements: ScenarioRequirement[];
  /** Overrides the shared enterprise notes (`src/data/scenarios/enterprise-notes.ts`). */
  enterpriseNotes?: EnterpriseNote[];
}
