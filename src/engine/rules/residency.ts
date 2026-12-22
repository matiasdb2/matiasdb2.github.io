/**
 * Residency and jurisdiction: checks the data path against what the workload brief says may
 * leave the datacentre or the home jurisdiction. Zones on the canvas are drawings and are not
 * read here: only sources, ingestion methods and storage settings count.
 */
import type { Finding, ResidencyRule } from '../../types';
import { DOCS } from '../../data/docs';
import { SOURCE_SPECS } from '../../data/source-catalog';
import { makeFinding, type ValidationRule } from './types';

const RESIDENCY_LABEL: Record<ResidencyRule, string> = {
  none: 'no residency requirement',
  'data-onprem': 'some data must remain on-premises',
  'processing-onprem': 'restricted data must be processed on-premises',
  'masked-only': 'only masked or aggregated data may leave on-premises',
  'cloud-store-only': 'the cloud may store restricted data but not process it',
};

/** Geo-redundant options copy data to the paired region. */
const GEO_REPLICATED = ['GRS', 'RA-GRS', 'GZRS', 'RA-GZRS'];

export const residencyRule: ValidationRule = {
  id: 'residency',
  title: 'Data residency',
  description: 'Checks what leaves the datacentre and where copies are kept against the residency requirement. A private route or a region choice alone does not prove residency.',
  run({ graph, profile }) {
    const out: Finding[] = [];
    const onPrem = graph.nodes.filter((n) => {
      const spec = SOURCE_SPECS[n.def.type as keyof typeof SOURCE_SPECS];
      return !!spec?.locations.includes('onprem') && (n.props.location ?? spec.locations[0]) === 'onprem';
    });
    const residency = profile.residency;

    if (onPrem.length && !residency && (profile.regulated || profile.sensitiveData)) {
      out.push(makeFinding('residency', 'undecided', 'unknown', 'security', {
        title: 'Residency requirement not stated',
        what: `The design copies or queries ${onPrem.map((n) => n.label).join(', ')}, and the workload holds sensitive data, but the brief does not say what may leave the datacentre.`,
        why: 'Whether raw records may be copied to Azure decides the ingestion method, where masking runs and which compute may touch the data.',
        fix: 'Set "Residency" in the workload brief, even if the answer is "no requirement".',
        tags: ['residency'],
      }));
    }

    if (residency && residency !== 'none') {
      for (const s of onPrem) {
        if (s.props.restricted === false) {
          out.push(makeFinding('residency', `out-of-scope:${s.node.id}`, 'passed', 'security', {
            title: 'Outside the residency requirement',
            what: `${s.label} is marked as not covered by the residency requirement, so its data may leave the datacentre.`,
            why: 'Residency rules often apply to one business unit or data domain, not to every system.',
            assumption: 'The brief allows this system’s data to leave; the Studio takes the setting at its word.',
            evidence: [`Requirement: ${RESIDENCY_LABEL[residency]}`, `${s.label}: not covered`],
            basis: 'requirement', nodeIds: [s.node.id], tags: ['residency'],
          }));
          continue;
        }
        const leaves = String(s.props.leavesAs ?? 'raw');
        const method = String(s.props.method ?? '');
        const federated = method === 'federation';
        const evidence = [`Requirement: ${RESIDENCY_LABEL[residency]}`, `${s.label}: ingestion ${method || 'not set'}, leaves as ${leaves}`];
        if (leaves !== 'raw') {
          out.push(makeFinding('residency', `ok:${s.node.id}`, 'passed', 'security', {
            title: 'Only protected data leaves the datacentre',
            what: `${s.label} exports ${leaves} data, which fits the requirement that ${RESIDENCY_LABEL[residency]}.`,
            why: 'Protection applied on-premises means restricted values never cross the boundary.',
            assumption: 'The masking or aggregation step on-premises is outside the diagram; the Studio takes the stated value at its word.',
            evidence, basis: 'requirement', nodeIds: [s.node.id], tags: ['residency'],
          }));
          continue;
        }
        // Federation leaves data in place, but query results are still read by cloud compute.
        if (federated && residency === 'data-onprem') {
          out.push(makeFinding('residency', `federated:${s.node.id}`, 'recommendation', 'security', {
            title: 'Query results still leave the datacentre',
            what: `${s.label} is federated, so tables stay on-premises, but every query result is read into Databricks compute in Azure.`,
            why: 'Federation avoids a stored copy, not a transfer. If the restricted columns are selected, they cross the boundary on each query.',
            fix: 'Expose only non-restricted views to federation, or confirm that query results are allowed to leave.',
            evidence, basis: 'requirement', nodeIds: [s.node.id], tags: ['residency'],
          }));
          continue;
        }
        out.push(makeFinding('residency', `breach:${s.node.id}`, 'error', 'security', {
          title: 'Raw restricted data leaves the datacentre',
          what: federated
            ? `${s.label} is federated, so raw query results are processed by cloud compute, but the requirement is that ${RESIDENCY_LABEL[residency]}.`
            : `${s.label} copies raw records to Azure, but the requirement is that ${RESIDENCY_LABEL[residency]}.`,
          why: 'A private network path keeps traffic off the internet; it does not keep data inside the datacentre or the jurisdiction.',
          fix: residency === 'processing-onprem' || residency === 'cloud-store-only'
            ? 'Process restricted data on-premises and export only results, or mask or aggregate before export and set "Data leaves the datacentre as" accordingly.'
            : 'Mask, tokenise or aggregate on-premises before export, or keep the restricted tables out of the ingestion scope.',
          evidence, basis: 'requirement', nodeIds: [s.node.id], tags: ['residency'],
        }));
      }
    }

    if (profile.crossBorder === 'prohibited') {
      if (!profile.allowedRegions?.trim()) {
        out.push(makeFinding('residency', 'regions-unset', 'unknown', 'security', {
          title: 'Allowed regions not stated',
          what: 'Cross-border transfer is prohibited, but the brief does not list the allowed Azure regions or jurisdictions.',
          why: 'Without the list, nobody can check where storage, compute, backups and replicas are placed.',
          fix: 'List the allowed regions in the workload brief.',
          tags: ['residency'],
        }));
      }
      for (const s of graph.withCapability('lake-storage').filter((n) => GEO_REPLICATED.includes(String(n.props.redundancy)))) {
        out.push(makeFinding('residency', `geo:${s.node.id}`, 'warning', 'security', {
          title: 'Geo-replication copies data to another region',
          what: `${s.label} uses ${String(s.props.redundancy)}, which keeps a copy in the paired region.`,
          why: 'Most region pairs stay inside one geography, but some do not (Brazil South pairs with South Central US). Choosing a region does not stop copies being made elsewhere.',
          fix: 'Confirm the paired region is inside the allowed jurisdiction, or use ZRS and a backup or DR copy in an allowed region.',
          evidence: [`Allowed: ${profile.allowedRegions?.trim() || 'not stated'}`, `Redundancy: ${String(s.props.redundancy)}`],
          basis: 'requirement', docs: [DOCS.regionPairs, DOCS.storageRedundancy], nodeIds: [s.node.id], tags: ['residency'],
        }));
      }
    }
    return out;
  },
};
