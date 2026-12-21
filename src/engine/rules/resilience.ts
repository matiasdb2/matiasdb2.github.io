/**
 * Resilience: compares stated recovery objectives with the designed protection. High
 * availability (zones), restore points (soft delete, time travel), geo-replication and
 * cross-region recovery are different things, and each answers a different failure.
 */
import type { Finding } from '../../types';
import { DOCS } from '../../data/docs';
import { makeFinding, type ValidationRule } from './types';

const ZONE_ONLY = ['LRS', 'ZRS'];

export const resilienceRule: ValidationRule = {
  id: 'resilience',
  title: 'Resilience and recovery',
  description: 'Checks that the designed recovery matches the stated criticality, RTO, RPO and regional-outage requirement.',
  run({ graph, profile }) {
    const out: Finding[] = [];
    const workspaces = graph.ofType('databricks-workspace');
    const lakes = graph.withCapability('lake-storage');
    if (!workspaces.length && !lakes.length) return out;
    const { criticality, regionalOutage, rtoHours, rpoHours } = profile;
    const stated = [
      `Criticality: ${criticality ?? 'not stated'}`,
      `Regional outage: ${regionalOutage ?? 'not stated'}`,
      `RTO: ${rtoHours ?? 'not stated'} h · RPO: ${rpoHours ?? 'not stated'} h`,
    ];

    if (!criticality && profile.production) {
      out.push(makeFinding('resilience', 'undecided', 'unknown', 'operations', {
        title: 'Criticality and recovery objectives not stated',
        what: 'The workload is in production, but the brief does not say how critical it is or how fast it must recover.',
        why: 'Without them nobody can tell whether a single region, backups or a second region is the right answer, and each costs very differently.',
        fix: 'Set criticality (and, if known, RTO, RPO and whether a regional outage must be survived) in the workload brief.',
        tags: ['resilience'],
      }));
      return out;
    }
    if (criticality === 'low' && regionalOutage !== 'survive') {
      out.push(makeFinding('resilience', 'proportionate', 'passed', 'operations', {
        title: 'Recovery is proportionate to a low-criticality workload',
        what: 'A single region with zone redundancy and restore points fits a low-criticality workload.',
        why: 'Multi-region DR roughly doubles platform cost and operations; it is not needed when an outage can be waited out.',
        evidence: stated, basis: 'requirement', tags: ['resilience'],
      }));
    }

    const needsRegion = regionalOutage === 'survive' || (criticality === 'high' && rtoHours !== undefined && rtoHours <= 4);
    const drWorkspaces = workspaces.filter((w) => String(w.props.drPattern ?? 'none') !== 'none');
    if (needsRegion && workspaces.length && !drWorkspaces.length) {
      out.push(makeFinding('resilience', 'no-dr', criticality === 'high' ? 'error' : 'warning', 'operations', {
        title: 'No recovery from a regional outage',
        what: 'The requirement is to survive a regional outage (or recover within hours), but every workspace runs in a single region.',
        why: 'Zone redundancy protects against a datacentre failure, not a region-wide one. Recovery in another region needs workspaces, the metastore, data, identities, secrets, jobs, sources and BI ready there.',
        fix: 'Design a secondary region (passive is the usual start), replicate data and metadata, deploy both regions from CI/CD, and document failover.',
        evidence: stated, basis: 'requirement', docs: [DOCS.regionPairs], tags: ['resilience'],
      }));
    }
    if (needsRegion) {
      for (const l of lakes.filter((n) => ZONE_ONLY.includes(String(n.props.redundancy)))) {
        out.push(makeFinding('resilience', `zone-only:${l.node.id}`, 'warning', 'operations', {
          title: 'Zone redundancy is not regional DR',
          what: `${l.label} uses ${String(l.props.redundancy)}, so every copy is in one region.`,
          why: 'If the region is unavailable, the data is too, whatever the secondary workspace looks like.',
          fix: 'Use GRS / RA-GRS, or replicate the tables you need (Delta deep clone or a pipeline) to storage in the secondary region.',
          evidence: [...stated, `Redundancy: ${String(l.props.redundancy)}`], basis: 'requirement', docs: [DOCS.storageRedundancy], nodeIds: [l.node.id], tags: ['resilience'],
        }));
      }
    }
    if (rpoHours !== undefined && rpoHours < 1 && needsRegion) {
      out.push(makeFinding('resilience', 'rpo', 'recommendation', 'operations', {
        title: 'Sub-hour RPO across regions needs proof',
        what: `The stated RPO is ${rpoHours} h.`,
        why: 'Geo-replication is asynchronous and has no RPO guarantee; table replication runs on a schedule. Measure the real lag before committing to the RPO.',
        fix: 'Monitor replication lag (last sync time, pipeline freshness) and alert when it exceeds the RPO.',
        evidence: stated, basis: 'requirement', docs: [DOCS.storageRedundancy], tags: ['resilience'],
      }));
    }
    for (const w of drWorkspaces) {
      if ((criticality === 'high' || criticality === 'medium') && w.props.failoverTested !== true) {
        out.push(makeFinding('resilience', `untested:${w.node.id}`, criticality === 'high' ? 'warning' : 'recommendation', 'operations', {
          title: 'Failover never tested',
          what: `${w.label} has a ${String(w.props.drPattern)} DR design, but failover is not tested.`,
          why: 'An untested failover usually fails on a forgotten dependency: a secret, a group, a source firewall rule, a BI connection.',
          fix: 'Write the runbook and rehearse failover and failback on a schedule.',
          evidence: stated, basis: 'requirement', nodeIds: [w.node.id], tags: ['resilience'],
        }));
      }
    }
    // Restore points are a separate concern from redundancy: replication copies deletions too.
    if (criticality === 'medium' || criticality === 'high') {
      for (const l of lakes.filter((n) => n.props.softDelete === false)) {
        out.push(makeFinding('resilience', `restore:${l.node.id}`, 'warning', 'operations', {
          title: 'No way back from an accidental delete',
          what: `${l.label} has soft delete off.`,
          why: 'Zone or geo-redundancy replicates a deletion within seconds. Only a restore point brings data back.',
          fix: 'Enable soft delete for blobs and containers, and keep a Delta time-travel window long enough to undo bad writes.',
          evidence: stated, docs: [DOCS.blobDataProtection], nodeIds: [l.node.id], tags: ['resilience'],
        }));
      }
    }
    return out;
  },
};
