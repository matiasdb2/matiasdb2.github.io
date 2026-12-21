import { describe, expect, it } from 'vitest';
import type { Architecture, PropertyValues } from '../types';
import { createArchitecture, createEdge, createNode } from './architecture';
import { calculateCost } from './cost-calculator';
import { evaluateArchitecture } from './evaluate';

type NodeSpec = [id: string, type: string, props?: PropertyValues];

function design(nodes: NodeSpec[], links: [string, string][] = [], profile: Partial<Architecture['profile']> = {}): Architecture {
  const a = createArchitecture({ mode: 'free', scenarioId: null });
  a.nodes = nodes.map(([id, type, props], i) => {
    const n = createNode(type, { x: i * 220, y: 0 }, id);
    n.props = { ...n.props, ...props };
    return n;
  });
  a.edges = links.map(([s, t], i) => createEdge(s, t, `e${i}`));
  a.profile = { ...a.profile, ...profile };
  return a;
}

const finding = (a: Architecture, id: string) => evaluateArchitecture(a).validation.findings.find((f) => f.id === id);
const injectedWs: NodeSpec = ['ws', 'databricks-workspace', { vnetInjection: true, secureClusterConnectivity: true }];

describe('network infrastructure', () => {
  it('asks for an explicit outbound path for clusters with no public IP', () => {
    const base: NodeSpec[] = [['adls', 'adls'], injectedWs];
    expect(finding(design(base, [], { production: true }), 'network:egress-path')?.severity).toBe('warning');
    expect(finding(design([...base, ['nat', 'nat-gateway'], ['vnet', 'vnet']], [], { production: true }), 'network:egress-path')?.severity).toBe('passed');
    expect(finding(design([...base, ['fw', 'azure-firewall'], ['vnet', 'vnet']], [], { production: true }), 'network:egress-path')?.severity).toBe('passed');
  });

  it('only a firewall filters cluster egress for sensitive data', () => {
    const base: NodeSpec[] = [['adls', 'adls'], injectedWs, ['vnet', 'vnet']];
    expect(finding(design([...base, ['nat', 'nat-gateway']], [], { sensitiveData: true }), 'network:egress-filter')?.severity).toBe('recommendation');
    expect(finding(design([...base, ['nat', 'nat-gateway']], [], { regulated: true }), 'network:egress-filter')?.severity).toBe('warning');
    expect(finding(design([...base, ['fw', 'azure-firewall']], [], { sensitiveData: true }), 'network:egress-filter')?.severity).toBe('passed');
  });

  it('serverless compute needs NCC private endpoints when the lake is private', () => {
    const nodes: NodeSpec[] = [['adls', 'adls'], ['ws', 'databricks-workspace'], ['sls', 'serverless-compute'], ['pl', 'private-link']];
    const links: [string, string][] = [['adls', 'sls'], ['pl', 'adls']];
    expect(finding(design(nodes, links), 'network:serverless-private')?.severity).toBe('warning');
    expect(finding(design([...nodes, ['ncc', 'databricks-ncc']], [...links, ['ncc', 'adls']]), 'network:serverless-private')).toBeUndefined();
    // Without private endpoints on the lake there is nothing to warn about.
    expect(finding(design(nodes, [['adls', 'sls']]), 'network:serverless-private')).toBeUndefined();
  });

  it('a restricted serverless network policy counts as serverless egress control', () => {
    const nodes: NodeSpec[] = [['adls', 'adls'], ['ws', 'databricks-workspace'], ['sls', 'serverless-compute']];
    expect(finding(design([...nodes, ['ncc', 'databricks-ncc']], [], { sensitiveData: true }), 'network:serverless-egress')?.severity).toBe('recommendation');
    expect(finding(design([...nodes, ['ncc', 'databricks-ncc', { egressPolicy: 'restricted' }]], [], { sensitiveData: true }), 'network:serverless-egress')).toBeUndefined();
  });

  it('a private-only workspace needs a way in', () => {
    const nodes: NodeSpec[] = [['adls', 'adls'], ['ws', 'databricks-workspace', { publicNetworkAccess: 'disabled' }]];
    expect(finding(design(nodes), 'network:reach:ws')?.severity).toBe('warning');
    expect(finding(design([...nodes, ['vnet', 'vnet'], ['b', 'bastion']]), 'network:reach:ws')).toBeUndefined();
    expect(finding(design([...nodes, ['vnet', 'vnet'], ['er', 'expressroute-gateway']]), 'network:reach:ws')).toBeUndefined();
  });

  it('private endpoints used from on-premises need DNS forwarding', () => {
    const nodes: NodeSpec[] = [['adls', 'adls'], ['ws', 'databricks-workspace'], ['pl', 'private-link'], ['vnet', 'vnet'], ['er', 'expressroute-gateway']];
    const links: [string, string][] = [['pl', 'adls']];
    expect(finding(design(nodes, links), 'network:hybrid-dns')?.severity).toBe('recommendation');
    expect(finding(design([...nodes, ['dns', 'dns-private-resolver']], links), 'network:hybrid-dns')?.severity).toBe('passed');
  });

  it('flags subnets without NSGs and gateways without a VNet', () => {
    const a = design([['adls', 'adls'], ['vnet', 'vnet', { nsgOnSubnets: false }]]);
    expect(finding(a, 'network:nsg:vnet')?.severity).toBe('warning');
    const ids = evaluateArchitecture(design([['adls', 'adls'], ['fw', 'azure-firewall']])).validation.findings.map((f) => f.id);
    expect(ids.some((id) => id.includes('fw') && id.includes('virtual-network'))).toBe(true);
  });

  it('a drawn gateway carries the on-premises cost instead of the workspace', () => {
    const ws: NodeSpec = ['ws', 'databricks-workspace', { onPremConnectivity: 'expressroute' }];
    const alone = calculateCost(design([ws]));
    expect(alone.components.find((c) => c.nodeId === 'ws')!.total).toBeGreaterThan(0);
    const drawn = calculateCost(design([ws, ['er', 'expressroute-gateway', { circuit: 'metered-1g' }]]));
    expect(drawn.components.find((c) => c.nodeId === 'ws')!.total).toBe(0);
    expect(drawn.total).toBeCloseTo(alone.total, 6);
  });
});
