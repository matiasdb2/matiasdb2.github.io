/**
 * On-premises reachability that depends on more than one node.
 *
 * Lakehouse Federation (a `federationSource` on a SQL warehouse or classic compute) can
 * query an on-prem database only when the query runs in the classic compute plane, inside a
 * VNet-injected workspace that has a private connection to the datacentre (ExpressRoute or
 * site-to-site VPN). A node's own conditions cannot see the workspace's settings, so the
 * graph calls `assessFederation` after building the nodes and grants `onprem-connectivity`
 * to every federation node that qualifies. The ingestion-paths rule reuses the reasons to
 * explain failures.
 */
import type { ArchitectureEdge } from '../types';
import type { GraphNode } from './dependency-engine';
import { tr, tx } from '../i18n/site';

export interface FederationAssessment {
  node: GraphNode;
  /** True when the federation can reach on-premises sources. */
  reachable: boolean;
  /** Why it cannot (empty when reachable). */
  reasons: string[];
  /** The workspace whose network settings were checked (the best candidate). */
  workspace: GraphNode | null;
}

const ON_PREM_LINK_LABEL: Record<string, string> = { expressroute: tr('ExpressRoute'), vpn: 'site-to-site VPN' };

/** Which compute plane runs this node's queries. */
export function computePlane(n: GraphNode): 'classic' | 'serverless' {
  if (n.def.type === 'dbsql-warehouse') return n.props.warehouseType === 'serverless' ? 'serverless' : 'classic';
  if (n.def.type === 'databricks-compute') return 'classic';
  return n.caps.has('serverless-compute') ? 'serverless' : 'classic';
}

export function onPremLinkLabel(workspace: GraphNode): string | null {
  return ON_PREM_LINK_LABEL[String(workspace.props.onPremConnectivity)] ?? null;
}

function workspaceReasons(ws: GraphNode): string[] {
  const reasons: string[] = [];
  if (ws.props.vnetInjection !== true) reasons.push(tx`${ws.label} has no VNet injection, so classic compute has no route to the datacentre.`);
  if (!onPremLinkLabel(ws)) reasons.push(tx`${ws.label} has no private connection to the datacentre (on-premises connectivity: none). Set it to ExpressRoute or site-to-site VPN.`);
  return reasons;
}

/**
 * Can this compute node open connections into the datacentre? Only from the classic plane,
 * inside a VNet-injected workspace with ExpressRoute or site-to-site VPN.
 */
export function assessPrivateReach(node: GraphNode, nodes: readonly GraphNode[], edges: readonly ArchitectureEdge[]): Omit<FederationAssessment, 'node'> {
  const workspaces = nodes.filter((n) => n.def.type === 'databricks-workspace');
  // Prefer workspaces drawn as hosting this node; warehouses are often not connected, so fall back to all.
  const linked = new Set(edges.filter((e) => e.source === node.node.id || e.target === node.node.id).flatMap((e) => [e.source, e.target]));
  const candidates = workspaces.some((w) => linked.has(w.node.id)) ? workspaces.filter((w) => linked.has(w.node.id)) : workspaces;
  const ranked = candidates.map((w) => ({ w, reasons: workspaceReasons(w) })).sort((a, b) => a.reasons.length - b.reasons.length);
  const best = ranked[0] ?? null;

  const reasons: string[] = [];
  if (computePlane(node) === 'serverless') {
    reasons.push(tx`${node.label} runs on serverless compute, which cannot reach on-premises networks by default. Use a Pro or Classic SQL warehouse or classic compute.`);
  }
  if (!best) reasons.push(tr('There is no Azure Databricks workspace in the design.'));
  else reasons.push(...best.reasons);
  return { reachable: reasons.length === 0, reasons, workspace: best?.w ?? null };
}

export function assessFederation(nodes: readonly GraphNode[], edges: readonly ArchitectureEdge[]): FederationAssessment[] {
  return nodes.filter((n) => n.caps.has('lakehouse-federation')).map((node) => ({ node, ...assessPrivateReach(node, nodes, edges) }));
}
