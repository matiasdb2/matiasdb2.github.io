/**
 * Dependency engine: turns an Architecture document into an analysable graph.
 *
 * - resolves each node's definition, effective properties and capabilities
 * - classifies every edge (data, control, secrets, governance, …) and its validity
 * - answers graph questions used by rules and requirement checks (paths, neighbours)
 * - evaluates per-component dependencies declared in the catalogue
 */
import type {
  Architecture,
  ArchitectureEdge,
  ArchitectureNode,
  Capability,
  ComponentDefinition,
  EdgeKind,
  Finding,
  PropertyValues,
  ScoreDimension,
} from '../types';
import { getComponent } from '../data/components';
import { CAPABILITY_LABELS, EDGE_KIND_LABELS } from '../data/capabilities';
import { evaluateCondition, resolveCapabilities, resolveProps } from './conditions';
import { nodeLabel } from './architecture';
import { assessFederation } from './connectivity';
import { tr, tx } from '../i18n/site';

export interface GraphNode {
  node: ArchitectureNode;
  def: ComponentDefinition;
  props: PropertyValues;
  caps: Set<Capability>;
  label: string;
}

export interface EdgeClassification {
  kind: EdgeKind;
  valid: boolean;
  /** Data edge drawn against the direction of data flow (e.g. Power BI → SQL Warehouse). */
  reversed: boolean;
  label: string;
  note?: string;
}

export interface ClassifiedEdge extends EdgeClassification {
  edge: ArchitectureEdge;
  source: GraphNode;
  target: GraphNode;
}

/** Classifies a connection between two component types. Pure and order-sensitive. */
export function classifyEdge(src: ComponentDefinition, tgt: ComponentDefinition): EdgeClassification {
  // Hybrid components (ADF) trigger processing rather than sending data to it.
  if (src.graph.controlTargets?.includes(tgt.category) && !tgt.graph.emits) {
    return { kind: 'control', valid: true, reversed: false, label: src.graph.emitLabel ?? EDGE_KIND_LABELS.control };
  }
  if (src.graph.emits) {
    return { kind: src.graph.emits, valid: true, reversed: false, label: src.graph.emitLabel ?? EDGE_KIND_LABELS[src.graph.emits] };
  }
  if (tgt.graph.emits) {
    // e.g. Databricks → Key Vault ("reads secrets"), ADF → Azure Monitor ("sends logs").
    return { kind: tgt.graph.emits, valid: true, reversed: false, label: tgt.graph.emitLabel ?? EDGE_KIND_LABELS[tgt.graph.emits] };
  }
  if (src.graph.emitsData && tgt.graph.acceptsData) {
    return { kind: 'data', valid: true, reversed: false, label: EDGE_KIND_LABELS.data };
  }
  if (tgt.graph.emitsData && src.graph.acceptsData) {
    return {
      kind: 'data',
      valid: true,
      reversed: true,
      label: EDGE_KIND_LABELS.data,
      note: tx`${tgt.shortName} provides data to ${src.shortName}; the arrow points against the data flow.`,
    };
  }
  return {
    kind: 'data',
    valid: false,
    reversed: false,
    label: tr('invalid'),
    note: tx`${src.shortName} does not produce data that ${tgt.shortName} can consume.`,
  };
}

export class ArchitectureGraph {
  readonly nodes: GraphNode[];
  readonly edges: ClassifiedEdge[];
  readonly unknownNodes: ArchitectureNode[];
  private readonly byId: Map<string, GraphNode>;

  constructor(arch: Pick<Architecture, 'nodes' | 'edges'>) {
    this.nodes = [];
    this.unknownNodes = [];
    for (const node of arch.nodes) {
      const def = getComponent(node.type);
      if (!def) {
        this.unknownNodes.push(node);
        continue;
      }
      const props = resolveProps(def, node.props);
      this.nodes.push({ node, def, props, caps: resolveCapabilities(def, props), label: nodeLabel(node) });
    }
    this.byId = new Map(this.nodes.map((n) => [n.node.id, n]));
    this.edges = [];
    for (const edge of arch.edges) {
      const source = this.byId.get(edge.source);
      const target = this.byId.get(edge.target);
      if (!source || !target || source === target) continue;
      this.edges.push({ edge, source, target, ...classifyEdge(source.def, target.def) });
    }
    // Cross-node capability: federation reaches on-prem only through a connected workspace.
    for (const a of assessFederation(this.nodes, arch.edges)) if (a.reachable) a.node.caps.add('onprem-connectivity');
  }

  get(id: string): GraphNode | undefined {
    return this.byId.get(id);
  }

  ofType(type: string): GraphNode[] {
    return this.nodes.filter((n) => n.def.type === type);
  }

  withCapability(cap: Capability): GraphNode[] {
    return this.nodes.filter((n) => n.caps.has(cap));
  }

  has(cap: Capability): boolean {
    return this.nodes.some((n) => n.caps.has(cap));
  }

  hasType(type: string): boolean {
    return this.nodes.some((n) => n.def.type === type);
  }

  edgesOf(id: string): ClassifiedEdge[] {
    return this.edges.filter((e) => e.source.node.id === id || e.target.node.id === id);
  }

  neighbours(id: string): GraphNode[] {
    return this.edgesOf(id).map((e) => (e.source.node.id === id ? e.target : e.source));
  }

  isConnectedTo(id: string, cap: Capability): boolean {
    return this.neighbours(id).some((n) => n.caps.has(cap));
  }

  isConnectedToType(id: string, type: string): boolean {
    return this.neighbours(id).some((n) => n.def.type === type);
  }

  /** Data successors following the effective direction of data flow. */
  dataSuccessors(id: string): GraphNode[] {
    const out: GraphNode[] = [];
    for (const e of this.edges) {
      if (e.kind !== 'data' || !e.valid) continue;
      const from = e.reversed ? e.target : e.source;
      const to = e.reversed ? e.source : e.target;
      if (from.node.id === id) out.push(to);
    }
    return out;
  }

  /** Data predecessors following the effective direction of data flow. */
  dataPredecessors(id: string): GraphNode[] {
    const out: GraphNode[] = [];
    for (const e of this.edges) {
      if (e.kind !== 'data' || !e.valid) continue;
      const from = e.reversed ? e.target : e.source;
      const to = e.reversed ? e.source : e.target;
      if (to.node.id === id) out.push(from);
    }
    return out;
  }

  /**
   * Shortest directed data path from any node providing `from` to any node providing `to`.
   * Returns the path (as graph nodes) or null.
   */
  findDataPath(from: Capability | ((n: GraphNode) => boolean), to: Capability | ((n: GraphNode) => boolean)): GraphNode[] | null {
    const isFrom = typeof from === 'function' ? from : (n: GraphNode) => n.caps.has(from);
    const isTo = typeof to === 'function' ? to : (n: GraphNode) => n.caps.has(to);
    const starts = this.nodes.filter(isFrom);
    // A single node providing both ends satisfies the path trivially.
    const direct = starts.find(isTo);
    if (direct) return [direct];
    const queue: GraphNode[] = [...starts];
    const parent = new Map<string, GraphNode | null>(starts.map((s) => [s.node.id, null]));
    while (queue.length) {
      const current = queue.shift()!;
      for (const next of this.dataSuccessors(current.node.id)) {
        if (parent.has(next.node.id)) continue;
        parent.set(next.node.id, current);
        if (isTo(next)) {
          const path: GraphNode[] = [next];
          let p = parent.get(next.node.id) ?? null;
          while (p) {
            path.unshift(p);
            p = parent.get(p.node.id) ?? null;
          }
          return path;
        }
        queue.push(next);
      }
    }
    return null;
  }

  /** Nodes with no edges at all. */
  orphans(): GraphNode[] {
    const connected = new Set<string>();
    for (const e of this.edges) {
      connected.add(e.source.node.id);
      connected.add(e.target.node.id);
    }
    return this.nodes.filter((n) => !connected.has(n.node.id));
  }
}

const SECURITY_CAPS: Capability[] = ['catalog', 'identity', 'secrets', 'private-network', 'virtual-network', 'egress-control', 'stable-egress', 'hybrid-network', 'hybrid-dns', 'admin-access', 'serverless-private-access', 'serverless-egress-control', 'audit', 'lineage', 'fine-grained-access'];
const CICD_CAPS: Capability[] = ['source-control', 'ci-cd', 'deployment-approvals', 'infrastructure-as-code', 'databricks-deployment'];

function dimensionForCapability(cap: Capability): ScoreDimension {
  if (SECURITY_CAPS.includes(cap)) return 'security';
  if (CICD_CAPS.includes(cap)) return 'cicd';
  return 'maintainability';
}

const SUGGESTIONS: Partial<Record<Capability, string[]>> = {
  'databricks-workspace': ['databricks-workspace'],
  'lake-storage': ['adls'],
  'spark-compute': ['databricks-compute', 'serverless-compute', 'lakeflow-pipelines'],
  'stream-processing': ['structured-streaming', 'lakeflow-pipelines'],
  'stream-ingestion': ['event-hubs', 'iot-hub'],
  catalog: ['unity-catalog'],
  'source-control': ['devops-repos'],
  'ci-cd': ['devops-pipelines'],
  'ml-lifecycle': ['mlflow'],
  llm: ['model-serving', 'azure-openai'],
  'embedding-inference': ['model-serving', 'azure-openai'],
  'vector-search': ['vector-search'],
  'table-format': ['delta-lake'],
  'sql-serving': ['dbsql-warehouse'],
  identity: ['entra-id'],
};

/** Evaluates catalogue-declared dependencies for every node. */
export function evaluateDependencies(graph: ArchitectureGraph): Finding[] {
  const findings: Finding[] = [];
  for (const gn of graph.nodes) {
    const failedPresence = new Set<Capability>();
    for (const dep of gn.def.dependencies) {
      if (dep.when && !evaluateCondition(dep.when, gn.props)) continue;
      if (dep.connected && failedPresence.has(dep.capability)) continue;
      const satisfied = dep.connected ? graph.isConnectedTo(gn.node.id, dep.capability) : graph.has(dep.capability);
      const capLabel = CAPABILITY_LABELS[dep.capability];
      const id = `dependency:${gn.node.id}:${dep.capability}${dep.connected ? ':connected' : ''}`;
      if (satisfied) {
        findings.push({
          id,
          ruleId: 'component-dependencies',
          severity: 'passed',
          dimension: dimensionForCapability(dep.capability),
          title: `${gn.label}: ${capLabel} ${dep.connected ? 'connected' : 'available'}`,
          what: tx`${gn.label} has the ${capLabel} it depends on.`,
          why: dep.reason,
          nodeIds: [gn.node.id],
          tags: ['dependencies'],
          weight: 0.5,
        });
        continue;
      }
      if (!dep.connected) failedPresence.add(dep.capability);
      findings.push({
        id,
        ruleId: 'component-dependencies',
        severity: dep.severity,
        dimension: dimensionForCapability(dep.capability),
        title: dep.connected
          ? tx`${gn.label} is not connected to ${capLabel}`
          : tx`${gn.label} needs ${capLabel}`,
        what: dep.connected
          ? tx`${gn.label} has no connection to a component providing ${capLabel}.`
          : tx`${gn.label} depends on ${capLabel}, but nothing in the design provides it.`,
        why: dep.reason,
        fix: dep.connected
          ? tx`Draw a connection between ${gn.label} and the component providing ${capLabel}${graph.has(dep.capability) ? '' : tr(' (add one first)')}.`
          : tx`Add a component that provides ${capLabel}.`,
        suggestedComponents: SUGGESTIONS[dep.capability],
        nodeIds: [gn.node.id],
        tags: ['dependencies', dep.capability],
      });
    }
  }
  return findings;
}
