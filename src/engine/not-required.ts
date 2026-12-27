/**
 * "Not required here": controls learners often add by reflex (Key Vault, Private Link,
 * ExpressRoute, a second region, a firewall) that this workload does not call for. Listing
 * them, with the reason, teaches context instead of rewarding a longer service list. A control
 * is listed only when it is absent from the design and the workload description rules it out;
 * nothing here affects the score.
 */
import type { Finding, NotRequiredControl, WorkloadProfile } from '../types';
import type { ArchitectureGraph } from './dependency-engine';
import { tr } from '../i18n/site';

export function notRequiredControls(graph: ArchitectureGraph, profile: WorkloadProfile, findings: Finding[]): NotRequiredControl[] {
  if (!graph.nodes.length) return [];
  const out: NotRequiredControl[] = [];
  const openFrom = (ruleId: string) => findings.some((f) => f.ruleId === ruleId && f.severity !== 'passed');

  if (!graph.has('secrets') && !openFrom('secrets')) {
    out.push({
      control: tr('Azure Key Vault'),
      reason: tr('No component in the design holds a password, key or client secret, so there is nothing to store. Identity-based sign-in (Entra ID, managed identities) needs no vault. Add one when something has a secret to keep.'),
    });
  }

  if (!graph.has('private-network') && !profile.sensitiveData && !profile.regulated) {
    out.push({
      control: tr('Private Link'),
      reason: tr('The workload has no sensitive or regulated data, so public endpoints protected by Entra ID authentication and service firewalls are acceptable here. Private endpoints add DNS zones and network setup to every service. Many organisations still require them by policy.'),
    });
  }

  if (!graph.has('hybrid-network') && !profile.onPremSources) {
    out.push({
      control: tr('ExpressRoute or a VPN gateway'),
      reason: tr('No source is on-premises, so there is no private route to build. Cloud and SaaS sources are reached over their own endpoints.'),
    });
  }

  const drDecided = profile.regionalOutage !== undefined || profile.criticality !== undefined;
  const needsRegion = profile.regionalOutage === 'survive' || (profile.criticality === 'high' && profile.rtoHours !== undefined && profile.rtoHours <= 4);
  const hasDr = graph.ofType('databricks-workspace').some((w) => String(w.props.drPattern ?? 'none') !== 'none');
  if (drDecided && !needsRegion && !hasDr) {
    out.push({
      control: tr('A second region (disaster recovery)'),
      reason: tr('The workload can wait out a regional outage, so a second region would roughly double platform cost and operations without a requirement for it. Zone-redundant storage and restore points cover local failures.'),
    });
  }

  if (!graph.has('egress-control') && profile.publicEgress !== 'prohibited' && !profile.sensitiveData && !profile.regulated) {
    out.push({
      control: tr('Azure Firewall'),
      reason: tr('Outbound internet access is not restricted and there is no sensitive data to keep in, so filtering egress through a firewall adds an always-on charge without a requirement behind it.'),
    });
  }

  return out;
}
