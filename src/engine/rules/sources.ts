/**
 * Sources rule: every source system on the canvas must be wired to the component that
 * implements its ingestion method, that component must be configured for this source, and
 * on-premises sources need a private route for methods where the platform opens the connection.
 */
import type { Finding } from '../../types';
import { makeFinding, type ValidationRule } from './types';
import { getComponent } from '../../data/components';
import { INGESTION_METHODS, LAKEFLOW_CONNECTORS, SOURCE_SPECS, lakeflowConnector, type IngestionMethod } from '../../data/source-catalog';
import { assessPrivateReach, onPremLinkLabel } from '../connectivity';
import type { ArchitectureGraph, GraphNode } from '../dependency-engine';
import type { ArchitectureEdge } from '../../types';
import { tr, tx } from '../../i18n/site';

const names = (types: string[]) => types.map((t) => getComponent(t)?.shortName ?? t).join(tr(' or '));
const optionLabel = (options: { value: string; label: string }[], v: string) => options.find((o) => o.value === v)?.label ?? v;
const FEDERATION_LABEL: Record<string, string> = { sqlserver: tr('SQL Server'), postgresql: tr('PostgreSQL'), mysql: tr('MySQL'), oracle: tr('Oracle'), snowflake: tr('Snowflake') };

/** Whether the target can open a connection into the datacentre for this method, and why not. */
function onPremReach(method: IngestionMethod, target: GraphNode, graph: ArchitectureGraph, edges: readonly ArchitectureEdge[]): { ok: boolean; via?: string; reason?: string; fix: string } {
  if (method === 'adf') {
    return target.caps.has('onprem-connectivity')
      ? { ok: true, via: tr('self-hosted integration runtime'), fix: '' }
      : { ok: false, reason: tx`${target.label} has no self-hosted integration runtime; Azure-hosted runtimes cannot reach the datacentre.`, fix: tx`Enable “Self-hosted integration runtime” on ${target.label} (two nodes for production).` };
  }
  if (method === 'lakeflow-connect') {
    return target.caps.has('onprem-connectivity')
      ? { ok: true, via: tr('ingestion gateway over private connectivity'), fix: '' }
      : { ok: false, reason: tx`${target.label} has no private connectivity to the source network.`, fix: tx`Turn on “Private connectivity to source network” on ${target.label} (ExpressRoute or VPN from the workspace VNet).` };
  }
  if (method === 'federation' || method === 'custom-code') {
    if (target.def.type === 'azure-functions') {
      return { ok: false, reason: tx`${target.label} is not modelled with VNet integration to the datacentre.`, fix: tr('Run the code on classic compute in a VNet-injected workspace with ExpressRoute or VPN, or let the source push files to ADLS.') };
    }
    const r = assessPrivateReach(target, graph.nodes, edges);
    return r.reachable
      ? { ok: true, via: tx`classic compute over ${r.workspace ? onPremLinkLabel(r.workspace) : tr('a private link')}`, fix: '' }
      : { ok: false, reason: r.reasons.join(' '), fix: tr('Run it on classic compute (Pro/Classic warehouse or classic cluster) in a VNet-injected workspace with on-premises connectivity set to ExpressRoute or VPN.') };
  }
  // auto-loader (SFTP pull) from serverless or classic compute is not modelled with a private route.
  return { ok: false, reason: tx`${target.label} pulls from the server, but nothing gives it a private route into the datacentre.`, fix: tr('Use Data Factory with a self-hosted IR, or have the server push files to ADLS.') };
}

export const sourcesRule: ValidationRule = {
  id: 'sources',
  title: tr('Source systems'),
  description: tr('Every source needs an ingestion component that matches its method, configured for that source and able to reach it.'),
  run({ graph, profile, arch }) {
    const out: Finding[] = [];
    for (const s of graph.nodes.filter((n) => n.def.category === 'sources')) {
      const spec = SOURCE_SPECS[s.def.type];
      if (!spec) continue;
      const id = s.node.id;
      const method = (spec.methods.includes(s.props.method as IngestionMethod) ? s.props.method : spec.methods[0]) as IngestionMethod;
      const info = INGESTION_METHODS[method];
      const location = String(s.props.location ?? spec.locations[0]);
      const successors = graph.dataSuccessors(id);

      if (!successors.length) {
        out.push(makeFinding('sources', `unconnected:${id}`, 'warning', 'maintainability', {
          title: tx`${s.label} is not ingested`,
          what: tx`${s.label} is a source, but nothing reads from it. Its method is ${info.label}.`,
          why: tr('A design should show how each source gets into the platform; otherwise the ingestion effort and cost are invisible.'),
          fix: tx`Draw a connection from ${s.label} to ${names(info.targets)}, or change its ingestion method.`,
          suggestedComponents: info.targets,
          nodeIds: [id],
          tags: ['sources', 'ingestion'],
        }));
        continue;
      }

      const target = successors.find((n) => info.targets.includes(n.def.type));
      if (!target) {
        const other = spec.methods.find((m) => successors.some((n) => INGESTION_METHODS[m].targets.includes(n.def.type)));
        out.push(makeFinding('sources', `method:${id}`, 'warning', 'maintainability', {
          title: tx`${s.label}: method and connection do not match`,
          what: tx`${s.label} is set to ${info.label}, which needs ${names(info.targets)}, but it connects to ${successors.map((n) => n.label).join(', ')}.`,
          why: tr('The method decides which service owns the connection, credentials and incremental state.'),
          fix: other
            ? tx`Set the source's ingestion method to ${INGESTION_METHODS[other].label}, or connect it to ${names(info.targets)}.`
            : tx`Connect ${s.label} to ${names(info.targets)}, or pick another ingestion method.`,
          suggestedComponents: info.targets,
          nodeIds: [id, ...successors.map((n) => n.node.id)],
          tags: ['sources', 'ingestion'],
        }));
        continue;
      }

      let configured = true;
      const noConnector = s.def.type === 'source-saas-app' && s.props.app === 'other';
      if (method === 'lakeflow-connect' && noConnector) {
        configured = false;
        out.push(makeFinding('sources', `no-connector:${id}`, 'warning', 'maintainability', {
          title: tx`${s.label} has no managed connector`,
          what: tx`${s.label} is set to an application without a Lakeflow Connect connector, but it is ingested through ${target.label}.`,
          why: tr('Lakeflow Connect only reads applications it has a connector for. Anything else needs Data Factory or code that calls the API.'),
          fix: tr('Set the ingestion method to Data Factory or custom code, and connect the source to that component.'),
          suggestedComponents: ['adf', 'serverless-compute', 'azure-functions'],
          nodeIds: [id, target.node.id],
          tags: ['sources', 'ingestion', 'saas'],
        }));
      }
      if (s.def.type === 'source-saas-app' && s.props.incremental === 'full' && profile.production) {
        out.push(makeFinding('sources', `full-extract:${id}`, 'recommendation', 'cost', {
          title: tx`${s.label} is extracted in full every run`,
          what: tx`${s.label} is read completely on every run instead of only what changed.`,
          why: tr('SaaS APIs have rate limits. Full extracts take longer and use more of the limit as the data grows, and they hide deletes unless you compare snapshots.'),
          fix: tr('Use an incremental cursor (an updated-since field or change feed) if the API offers one, and keep full extracts for small reference objects.'),
          nodeIds: [id],
          tags: ['sources', 'ingestion', 'saas'],
          weight: 0.5,
        }));
      }
      if (method === 'lakeflow-connect' && spec.connector && !noConnector) {
        const want = spec.connector(s.props);
        if (target.props.connector !== want) {
          configured = false;
          out.push(makeFinding('sources', `connector:${id}`, 'warning', 'maintainability', {
            title: tx`${target.label} is set to a different connector`,
            what: tx`${s.label} needs the ${optionLabel(LAKEFLOW_CONNECTORS, want)} connector, but ${target.label} uses ${optionLabel(LAKEFLOW_CONNECTORS, String(target.props.connector))}.`,
            why: tr('Each Lakeflow Connect pipeline reads one source through one connection.'),
            fix: tx`Set the source connector on ${target.label} to ${optionLabel(LAKEFLOW_CONNECTORS, want)}, or add a separate Lakeflow Connect node for this source.`,
            nodeIds: [id, target.node.id],
            tags: ['sources', 'ingestion'],
          }));
        }
        const status = lakeflowConnector(want)?.status;
        if (status === 'Beta' && profile.production) {
          out.push(makeFinding('sources', `beta:${id}`, 'recommendation', 'operations', {
            title: tx`${optionLabel(LAKEFLOW_CONNECTORS, want)} connector is in Beta`,
            what: tx`The Azure Databricks docs mark this connector as Beta (checked December 2026), and the workload is production.`,
            why: tr('Beta features are off by default and are not covered by production support.'),
            fix: tx`Confirm current status on the connector page. For production, consider ${spec.methods.filter((m) => m !== 'lakeflow-connect').map((m) => INGESTION_METHODS[m].label).join(tr(' or '))}.`,
            nodeIds: [id, target.node.id],
            tags: ['sources', 'operations'],
            weight: 0.5,
          }));
        }
      }
      if (method === 'federation' && spec.federation) {
        const want = spec.federation(s.props);
        if (target.props.federationSource !== want) {
          configured = false;
          out.push(makeFinding('sources', `federation:${id}`, 'warning', 'maintainability', {
            title: tx`${target.label} is not federated to ${s.label}`,
            what: tx`${s.label} is queried through Lakehouse Federation, but ${target.label} has its federation source set to ${String(target.props.federationSource)}.`,
            why: tr('Federation needs a Unity Catalog connection and foreign catalog for this source type.'),
            fix: tx`Set “Lakehouse Federation source” on ${target.label} to ${FEDERATION_LABEL[want] ?? want}.`,
            nodeIds: [id, target.node.id],
            tags: ['sources', 'federation'],
          }));
        }
      }

      if (location === 'onprem' && info.inbound) {
        const reach = onPremReach(method, target, graph, arch.edges);
        if (!reach.ok) {
          const pushOption = spec.methods.find((m) => !INGESTION_METHODS[m].inbound);
          out.push(makeFinding('sources', `onprem:${id}`, 'error', 'security', {
            title: tx`${s.label} is on-premises and cannot be reached`,
            what: tx`${s.label} runs in the datacentre and is read through ${target.label}. ${reach.reason}`,
            why: tr('Azure-hosted runtimes and serverless compute cannot open connections into a private datacentre.'),
            fix: pushOption ? tx`${reach.fix} Alternatively, use ${INGESTION_METHODS[pushOption].label}, which needs no inbound access.` : reach.fix,
            nodeIds: [id, target.node.id],
            tags: ['sources', 'onprem'],
            weight: 2,
          }));
          continue;
        }
        if (configured) {
          out.push(makeFinding('sources', `ok:${id}`, 'passed', 'maintainability', {
            title: tx`${s.label} is ingested`,
            what: tx`${s.label} (on-premises) is read by ${target.label} through ${info.label}, via ${reach.via}.`,
            why: tr('Each source has a defined, reachable ingestion path.'),
            nodeIds: [id],
            tags: ['sources'],
          }));
        }
        continue;
      }
      if (configured) {
        out.push(makeFinding('sources', `ok:${id}`, 'passed', 'maintainability', {
          title: tx`${s.label} is ingested`,
          what: tx`${s.label} is read by ${target.label} through ${info.label}.`,
          why: tr('Each source has a defined ingestion path.'),
          nodeIds: [id],
          tags: ['sources'],
        }));
      }
    }
    return out;
  },
};

/** On-premises sources drawn on the canvas (used to defer the profile-level on-prem check). */
export function onPremSourceNodes(graph: ArchitectureGraph): GraphNode[] {
  return graph.nodes.filter((n) => n.def.category === 'sources' && String(n.props.location ?? SOURCE_SPECS[n.def.type]?.locations[0]) === 'onprem');
}
