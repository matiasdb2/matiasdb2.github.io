/** Phase 2 (P1.1, P1.3): residency on the data path and plane-aware private networking. */
import { describe, expect, it } from 'vitest';
import { parseAnnotations } from './architecture';
import { design, finding, type NodeSpec } from './test-support/design';

describe('P1.1 residency is checked on the data path', () => {
  const nodes = (leavesAs: string, method = 'adf'): NodeSpec[] => [['sql', 'source-sqlserver', { location: 'onprem', leavesAs, method }], ['adf', 'adf'], ['adls', 'adls']];
  const links: [string, string][] = [['sql', 'adf'], ['adf', 'adls']];
  it('an unstated requirement on sensitive on-prem data is a decision', () => {
    expect(finding(design(nodes('raw'), links, { sensitiveData: true }), 'residency:undecided')?.severity).toBe('unknown');
  });
  it('raw export breaks "only masked data may leave"; masked export passes', () => {
    expect(finding(design(nodes('raw'), links, { residency: 'masked-only' }), 'residency:breach:sql')?.severity).toBe('error');
    expect(finding(design(nodes('masked'), links, { residency: 'masked-only' }), 'residency:ok:sql')?.severity).toBe('passed');
  });
  it('federation avoids a copy but not the transfer', () => {
    expect(finding(design(nodes('raw', 'federation'), links, { residency: 'data-onprem' }), 'residency:federated:sql')?.severity).toBe('recommendation');
    expect(finding(design(nodes('raw', 'federation'), links, { residency: 'processing-onprem' }), 'residency:breach:sql')?.severity).toBe('error');
  });
  it('geo-redundant storage is questioned when cross-border transfer is prohibited', () => {
    const a = design([['adls', 'adls', { redundancy: 'GRS' }]], [], { crossBorder: 'prohibited' });
    expect(finding(a, 'residency:geo:adls')?.severity).toBe('warning');
    expect(finding(a, 'residency:regions-unset')?.severity).toBe('unknown');
  });
  it('zone boundaries are kept as diagram metadata only', () => {
    const [z] = parseAnnotations([{ id: 'z', kind: 'zone', position: { x: 0, y: 0 }, boundary: 'on-prem' }, ]);
    expect(z.boundary).toBe('on-prem');
    expect(parseAnnotations([{ id: 'z', kind: 'zone', boundary: 'moon' }])[0].boundary).toBeUndefined();
  });
});

describe('P1.3 private endpoints protect only what they target', () => {
  const base: NodeSpec[] = [['ws', 'databricks-workspace'], ['adls', 'adls'], ['kv', 'key-vault']];
  it('an untargeted Private Link does not make the design private', () => {
    const a = design([...base, ['pl', 'private-link']], [], { sensitiveData: true });
    expect(finding(a, 'network:pl-untargeted:pl')?.severity).toBe('warning');
    expect(finding(a, 'network:private-missing')).toBeDefined();
    expect(finding(a, 'network:private')).toBeUndefined();
  });
  it('services without their own endpoint are listed', () => {
    const a = design([...base, ['pl', 'private-link']], [['pl', 'adls']], { sensitiveData: true });
    expect(finding(a, 'network:private-partial')?.nodeIds).toEqual(['kv']);
  });
  it('a pending endpoint does not count, and an unknown status is a decision', () => {
    const pending = design([...base, ['pl', 'private-link', { status: 'pending' }]], [['pl', 'adls'], ['pl', 'kv']], { sensitiveData: true });
    expect(finding(pending, 'network:pl-status:pl')?.severity).toBe('warning');
    expect(finding(pending, 'network:private-missing')).toBeDefined();
    expect(finding(design([...base, ['pl', 'private-link', { status: 'unknown' }]], [['pl', 'adls']]), 'network:pl-status:pl')?.severity).toBe('unknown');
  });
  it('storage needs both dfs and blob endpoints', () => {
    expect(finding(design([...base, ['pl', 'private-link', { storageSubresources: 'dfs' }]], [['pl', 'adls']]), 'network:pl-subresource:pl')?.severity).toBe('recommendation');
  });
  it('serverless compute reading an on-prem source needs its own path', () => {
    const nodes: NodeSpec[] = [['ws', 'databricks-workspace', { vnetInjection: true, onPremConnectivity: 'expressroute' }], ['er', 'expressroute-gateway'], ['sql', 'source-sqlserver', { location: 'onprem', method: 'custom-code' }], ['job', 'serverless-compute']];
    expect(finding(design(nodes, [['sql', 'job']]), 'network:serverless-onprem:job')?.severity).toBe('warning');
    expect(finding(design([...nodes, ['ncc', 'databricks-ncc', { onPremPath: 'private-link-service' }]], [['sql', 'job']]), 'network:serverless-onprem:job')).toBeUndefined();
  });
  it('"no public egress" tightens serverless egress', () => {
    const a = design([['ws', 'databricks-workspace'], ['adls', 'adls'], ['job', 'serverless-compute']], [['adls', 'job']], { publicEgress: 'prohibited' });
    expect(finding(a, 'network:serverless-egress')?.severity).toBe('warning');
  });
});
