/**
 * Core domain types for Architecture Studio.
 *
 * These types are deliberately UI-agnostic: the simulation engine (validator, cost
 * calculator, scoring engine) only depends on this module and on the data catalogues.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Component catalogue
// ─────────────────────────────────────────────────────────────────────────────

export type ComponentCategory =
  | 'sources'
  | 'ingestion'
  | 'storage'
  | 'processing'
  | 'orchestration'
  | 'governance'
  | 'security'
  | 'network'
  | 'devops'
  | 'analytics'
  | 'ai';

/** `external`: a source system outside the platform (SAP, Snowflake, SharePoint…). */
export type Vendor = 'azure' | 'databricks' | 'partner' | 'external';

/**
 * Capabilities are the vocabulary the engine reasons with. Rules and scenario
 * requirements ask "does the design provide X?" instead of "does it contain service Y?",
 * so several components (or configurations) can satisfy the same need.
 */
export type Capability =
  | 'batch-ingestion'
  | 'stream-ingestion'
  | 'event-broker'
  | 'device-gateway'
  | 'file-ingestion'
  | 'cdc-ingestion'
  | 'saas-ingestion'
  | 'data-source'
  | 'onprem-connectivity'
  | 'lakehouse-federation'
  | 'lake-storage'
  | 'table-format'
  | 'relational-store'
  | 'operational-store'
  | 'spark-compute'
  | 'batch-processing'
  | 'stream-processing'
  | 'serverless-compute'
  | 'data-quality'
  | 'databricks-workspace'
  | 'orchestration'
  | 'catalog'
  | 'lineage'
  | 'audit'
  | 'fine-grained-access'
  | 'enterprise-catalog'
  | 'identity'
  | 'secrets'
  | 'private-network'
  | 'virtual-network'
  | 'egress-control'
  | 'stable-egress'
  | 'hybrid-network'
  | 'hybrid-dns'
  | 'admin-access'
  | 'serverless-private-access'
  | 'serverless-egress-control'
  | 'monitoring'
  | 'alerting'
  | 'source-control'
  | 'ci-cd'
  | 'deployment-approvals'
  | 'infrastructure-as-code'
  | 'databricks-deployment'
  | 'sql-serving'
  | 'bi'
  | 'ml-lifecycle'
  | 'model-serving'
  | 'vector-search'
  | 'llm';

export type PropertyValue = number | string | boolean;
export type PropertyValues = Record<string, PropertyValue>;

export interface SelectOption {
  value: string;
  label: string;
  hint?: string;
}

/** A declarative predicate over a node's property values. Serializable on purpose. */
export type PropertyCondition =
  | { prop: string; eq: PropertyValue }
  | { prop: string; neq: PropertyValue }
  | { prop: string; in: PropertyValue[] }
  | { prop: string; gte: number }
  | { prop: string; lte: number }
  | { all: PropertyCondition[] }
  | { any: PropertyCondition[] };

/** A capability that a component provides always, or only under a property condition. */
export type CapabilityGrant = Capability | { capability: Capability; when: PropertyCondition };

export type PropertyEffect = 'cost' | 'validation' | 'score';

interface PropertyBase {
  key: string;
  label: string;
  help?: string;
  /** What this property influences — shown in the properties panel. */
  affects?: PropertyEffect[];
  /** Hide the property unless the condition holds (e.g. min workers only when autoscaling). */
  visibleWhen?: PropertyCondition;
}

export interface NumberProperty extends PropertyBase {
  type: 'number';
  default: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

export interface SelectProperty extends PropertyBase {
  type: 'select';
  default: string;
  options: SelectOption[];
}

export interface BooleanProperty extends PropertyBase {
  type: 'boolean';
  default: boolean;
}

export type PropertyDefinition = NumberProperty | SelectProperty | BooleanProperty;

/** How the component participates in the graph and what an outgoing edge means. */
export type EdgeKind =
  | 'data'
  | 'control'
  | 'secrets'
  | 'identity'
  | 'governance'
  | 'network'
  | 'telemetry'
  | 'deploy'
  | 'source';

export interface ComponentDependency {
  /** Capability that must exist in the architecture… */
  capability: Capability;
  /** …and, if true, must be connected to this node (in either direction). */
  connected?: boolean;
  severity: 'error' | 'warning' | 'recommendation';
  /** Only evaluated when the node's properties satisfy this condition. */
  when?: PropertyCondition;
  reason: string;
}

export interface LearningContent {
  /** What the service does, in plain words. */
  what: string;
  /** Why it typically appears in a data platform. */
  why: string;
  whenToUse: string[];
  whenNotToUse: string[];
  alternatives: { name: string; note: string }[];
  tradeoffs: string[];
  costImpact: string;
  securityImpact: string;
  integrations: string[];
}

export interface ComponentDefinition {
  type: string;
  name: string;
  shortName: string;
  /** Former or familiar names — e.g. "Delta Live Tables". */
  formerly?: string;
  vendor: Vendor;
  category: ComponentCategory;
  /** Additional library sections the component is listed under (e.g. ADF under Orchestration). */
  secondaryCategories?: ComponentCategory[];
  /** Lucide icon name, resolved by the UI layer. */
  icon: string;
  tagline: string;
  description: string;
  capabilities: CapabilityGrant[];
  properties: PropertyDefinition[];
  dependencies: ComponentDependency[];
  /** Edge semantics when this node is the source of a connection. */
  graph: {
    /** Data can flow into this node. */
    acceptsData: boolean;
    /** Data can flow out of this node. */
    emitsData: boolean;
    /** Non-data edge kind emitted by this node (Key Vault → secrets, Unity Catalog → governance…). */
    emits?: Exclude<EdgeKind, 'data'>;
    /** For hybrid components (e.g. ADF): targets in these categories receive a control edge. */
    controlTargets?: ComponentCategory[];
    /** Label for non-data edges emitted by this node (defaults to the edge kind's label). */
    emitLabel?: string;
  };
  /**
   * Whether the component is duplicated per environment (dev/test/prod) for cost purposes.
   * Shared services such as Unity Catalog metastores or Azure DevOps are not.
   */
  environmentScoped: boolean;
  /** Key into the pricing model. */
  pricingKey: string;
  costCharacteristics: string;
  useCases: string[];
  limitations: string[];
  bestPractices: string[];
  learn: LearningContent;
}

// ─────────────────────────────────────────────────────────────────────────────
// Architecture document
// ─────────────────────────────────────────────────────────────────────────────

export interface ArchitectureNode {
  id: string;
  type: string;
  label?: string;
  position: { x: number; y: number };
  props: PropertyValues;
}

export interface ArchitectureEdge {
  id: string;
  source: string;
  target: string;
}

export interface EnvironmentSettings {
  /**
   * Declared environment names, normalised to lowercase (e.g. dev, uat, prod).
   * Any name is allowed; `engine/environments.ts` maps common names to a role.
   */
  environments: string[];
}

export interface CostAssumptions {
  /** Multiplier applied to regional list prices (1 = illustrative baseline region). */
  regionFactor: number;
  /** Size of each non-production environment relative to production (0.35 = 35 %). */
  nonProdFactor: number;
  /** Hours in a billing month. */
  hoursPerMonth: number;
  /** Overrides for unit prices in the pricing catalogue (key → price). */
  priceOverrides: Record<string, number>;
}

/** Workload context used by generic rules when no scenario is selected (free mode). */
export interface WorkloadProfile {
  production: boolean;
  streaming: boolean;
  onPremSources: boolean;
  sensitiveData: boolean;
  regulated: boolean;
  selfServiceBI: boolean;
  dataQuality: boolean;
  lineage: boolean;
  auditability: boolean;
  separationOfDuties: boolean;
  aiWorkloads: boolean;
  seasonalPeaks: boolean;
  /** Minimum environments the organisation expects (1–3). */
  requiredEnvironments: number;
  /** Retention requirement in years (0 = no explicit requirement). */
  retentionYears: number;
  /** Expected sustained event ingestion, MB/s (0 = none). */
  peakIngressMBps: number;
  /** Daily batch volume in TB (0 = unspecified). */
  dailyBatchTB: number;
  /** Target end-to-end latency for streaming data, seconds (0 = none). */
  streamingLatencySeconds: number;
}

export type ArchitectureMode = 'guided' | 'free';

/** Colours offered for canvas annotations (resolved per theme in theme.ts). */
export type AnnotationColor = 'slate' | 'blue' | 'orange' | 'green' | 'purple' | 'yellow' | 'pink';

/**
 * Visual-only canvas annotations: a rounded zone drawn behind components to group them
 * (e.g. "Ingestion"), or a free text label. The engine ignores them.
 */
export interface Annotation {
  id: string;
  kind: 'zone' | 'text';
  position: { x: number; y: number };
  width: number;
  height: number;
  color: AnnotationColor;
  text: string;
  /** Text size for `text` annotations. */
  size?: 'sm' | 'md' | 'lg';
}

export interface Architecture {
  schemaVersion: 1;
  id: string;
  name: string;
  mode: ArchitectureMode;
  scenarioId: string | null;
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
  /** Zones and text labels; absent in exports made before annotations existed. */
  annotations?: Annotation[];
  settings: EnvironmentSettings;
  assumptions: CostAssumptions;
  /** Free-mode workload context (ignored when a scenario is active). */
  profile: WorkloadProfile;
  createdAt: string;
  updatedAt: string;
}
