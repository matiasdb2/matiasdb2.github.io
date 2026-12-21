/** Phase 2 (P1.2 identity scopes) and Phase 3 (P1.4 observability, P1.5 resilience). */
import { describe, expect, it } from 'vitest';
import { design, finding, ids, type NodeSpec } from './test-support/design';

describe('P1.2 identity scopes', () => {
  const base: NodeSpec[] = [['ws', 'databricks-workspace'], ['adls', 'adls']];
  it('broad admin scope is flagged, harder under separation of duties', () => {
    expect(finding(design([...base, ['id', 'entra-id', { adminRoleScope: 'subscription' }]]), 'identity:scope:id')?.severity).toBe('recommendation');
    expect(finding(design([...base, ['id', 'entra-id', { adminRoleScope: 'management-group' }]], [], { separationOfDuties: true }), 'identity:scope:id')?.severity).toBe('warning');
    expect(finding(design([...base, ['id', 'entra-id']]), 'identity:scope:id')).toBeUndefined();
  });
  it('an undecided scope is a decision only when it matters', () => {
    expect(finding(design([...base, ['id', 'entra-id', { adminRoleScope: 'unknown' }]]), 'identity:scope:id')).toBeUndefined();
    expect(finding(design([...base, ['id', 'entra-id', { adminRoleScope: 'unknown' }]], [], { regulated: true }), 'identity:scope:id')?.severity).toBe('unknown');
  });
  it('one automation identity across environments is flagged in production', () => {
    expect(finding(design([...base, ['id', 'entra-id', { workloadIdentities: 'shared' }]], [], { production: true }), 'identity:shared-identity:id')).toBeDefined();
  });
  it('Unity Catalog storage access prefers the Access Connector identity', () => {
    expect(finding(design([...base, ['uc', 'unity-catalog']]), 'identity:uc-storage:uc')?.severity).toBe('passed');
    expect(finding(design([...base, ['uc', 'unity-catalog', { storageIdentity: 'service-principal' }]]), 'identity:uc-storage:uc')?.severity).toBe('recommendation');
    expect(finding(design([...base, ['uc', 'unity-catalog', { storageIdentity: 'unknown' }]], [], { sensitiveData: true }), 'identity:uc-storage:uc')?.severity).toBe('unknown');
  });
});

describe('P1.4 telemetry is checked as a path', () => {
  const base: NodeSpec[] = [['ws', 'databricks-workspace'], ['adls', 'adls']];
  it('a monitor without diagnostic settings receives nothing', () => {
    expect(finding(design([...base, ['mon', 'azure-monitor', { diagnosticSettings: false }]], [], { production: true }), 'monitoring:diagnostics:mon')?.severity).toBe('warning');
  });
  it('a monitor nothing is connected to is questioned', () => {
    expect(finding(design([...base, ['mon', 'azure-monitor']], [], { production: true }), 'monitoring:senders:mon')).toBeDefined();
    expect(finding(design([...base, ['mon', 'azure-monitor']], [['ws', 'mon']], { production: true }), 'monitoring:senders:mon')).toBeUndefined();
  });
  it('alerts without an action group do not count as alerting', () => {
    const a = design([...base, ['mon', 'azure-monitor', { alertRoute: 'none' }]], [['ws', 'mon']]);
    expect(finding(a, 'monitoring:route:mon')?.severity).toBe('warning');
    expect(finding(a, 'monitoring:no-alerts')).toBeDefined();
  });
});

describe('P1.5 recovery matches the stated objectives', () => {
  const nodes = (drPattern = 'none', redundancy = 'ZRS', extra: Record<string, string | boolean> = {}): NodeSpec[] =>
    [['ws', 'databricks-workspace', { drPattern, ...extra }], ['adls', 'adls', { redundancy }]];
  it('unstated criticality in production is one decision, nothing else', () => {
    const a = design(nodes(), [], { production: true });
    expect(finding(a, 'resilience:undecided')?.severity).toBe('unknown');
    expect(ids(a, 'resilience:')).toEqual(['resilience:undecided=unknown']);
  });
  it('low criticality does not demand multi-region DR', () => {
    const a = design(nodes(), [], { criticality: 'low' });
    expect(finding(a, 'resilience:proportionate')?.severity).toBe('passed');
    expect(finding(a, 'resilience:no-dr')).toBeUndefined();
  });
  it('surviving a regional outage needs a second region, and zone redundancy is not that', () => {
    const a = design(nodes(), [], { criticality: 'high', regionalOutage: 'survive' });
    expect(finding(a, 'resilience:no-dr')?.severity).toBe('error');
    expect(finding(a, 'resilience:zone-only:adls')?.severity).toBe('warning');
  });
  it('a DR design for a critical workload must be tested', () => {
    const untested = design(nodes('passive', 'GRS'), [], { criticality: 'high', regionalOutage: 'survive' });
    expect(finding(untested, 'resilience:no-dr')).toBeUndefined();
    expect(finding(untested, 'resilience:untested:ws')?.severity).toBe('warning');
    expect(finding(design(nodes('passive', 'GRS', { failoverTested: true }), [], { criticality: 'high', regionalOutage: 'survive' }), 'resilience:untested:ws')).toBeUndefined();
  });
  it('redundancy is not a restore point', () => {
    const a = design([['ws', 'databricks-workspace'], ['adls', 'adls', { softDelete: false }]], [], { criticality: 'medium' });
    expect(finding(a, 'resilience:restore:adls')?.severity).toBe('warning');
  });
});
