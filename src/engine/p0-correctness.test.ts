/**
 * P0 correctness: secrets only where secret material exists, separate AI capabilities,
 * pipeline-level protection, explicit retention semantics, honest cost and safe import.
 */
import { describe, expect, it } from 'vitest';
import { calculateCost } from './cost-calculator';
import { evaluateArchitecture } from './evaluate';
import { parseArchitectureJSON, toJSON } from '../utils/exporters';
import { referenceLakehouse } from '../data/samples/reference-lakehouse';
import { design, finding, findings, ids, type NodeSpec } from './test-support/design';

const platform: NodeSpec[] = [['ws', 'databricks-workspace'], ['uc', 'unity-catalog'], ['adls', 'adls'], ['delta', 'delta-lake']];
const platformLinks: [string, string][] = [['adls', 'job'], ['job', 'delta'], ['uc', 'delta']];

describe('P0.1 secrets follow secret material, not component types', () => {
  it('identity-only serverless job needs no secret store', () => {
    const a = design([...platform, ['api', 'source-rest-api', { authentication: 'entra' }], ['job', 'serverless-compute']], [['api', 'job'], ...platformLinks]);
    expect(finding(a, 'secrets:missing')).toBeUndefined();
    const ok = finding(a, 'secrets:identity-only');
    expect(ok?.severity).toBe('passed');
    // Identity removes the secret, not the need for permissions.
    expect(ok?.why).toMatch(/authorisation|role/);
  });

  it('a workload with no external credentials gets no secret-store finding at all', () => {
    const a = design([...platform, ['job', 'serverless-compute']], platformLinks);
    expect(ids(a, 'secrets:')).toEqual([]);
  });

  it('a secret-bearing SaaS source without a secret store is flagged, harder for sensitive data', () => {
    const nodes: NodeSpec[] = [...platform, ['saas', 'source-saas-app', { authentication: 'api-key', method: 'custom-code' }], ['job', 'serverless-compute']];
    const links: [string, string][] = [['saas', 'job'], ...platformLinks];
    expect(finding(design(nodes, links), 'secrets:missing')?.severity).toBe('warning');
    const sensitive = finding(design(nodes, links, { sensitiveData: true }), 'secrets:missing');
    expect(sensitive?.severity).toBe('error');
    expect(sensitive?.evidence?.[0]).toMatch(/API key/i);
  });

  it('adding Key Vault resolves storage only when the consumer reads it; permissions stay separate', () => {
    const nodes: NodeSpec[] = [...platform, ['saas', 'source-saas-app', { authentication: 'api-key', method: 'custom-code' }], ['job', 'serverless-compute'], ['kv', 'key-vault']];
    const unlinked = design(nodes, [['saas', 'job'], ...platformLinks]);
    expect(finding(unlinked, 'secrets:missing')).toBeUndefined();
    expect(finding(unlinked, 'secrets:unlinked:saas')?.severity).toBe('recommendation');
    const linked = design(nodes, [['saas', 'job'], ['kv', 'job'], ...platformLinks]);
    const stored = finding(linked, 'secrets:stored:saas');
    expect(stored?.severity).toBe('passed');
    expect(stored?.why).toMatch(/does not grant access/);
  });

  it('Lakeflow Connect keeps source credentials in a Unity Catalog connection', () => {
    const a = design([...platform, ['crm', 'source-salesforce'], ['lfc', 'lakeflow-connect']], [['crm', 'lfc'], ['lfc', 'adls'], ['uc', 'delta']]);
    expect(finding(a, 'secrets:missing')).toBeUndefined();
    expect(finding(a, 'secrets:uc-connection')?.severity).toBe('passed');
  });

  it('a client secret on a service principal is secret material', () => {
    const a = design([...platform, ['adf', 'adf', { identity: 'sp-secret' }]], [['adf', 'adls']]);
    expect(finding(a, 'secrets:missing')?.severity).toBe('warning');
  });

  it('an undecided authentication is a decision, not a pass, and stays out of the score', () => {
    const a = design([...platform, ['api', 'source-rest-api', { authentication: 'unknown' }], ['job', 'serverless-compute']], [['api', 'job'], ...platformLinks]);
    const f = finding(a, 'secrets:undecided');
    expect(f?.severity).toBe('unknown');
    const ev = evaluateArchitecture(a);
    expect(ev.validation.counts.unknown).toBeGreaterThan(0);
    expect(ev.score.coverage.unknown).toBe(ev.validation.counts.unknown);
    expect(ev.score.coverage.confidence).not.toBe('high');
  });
});

describe('P0.2 embeddings, retrieval and generation are separate', () => {
  const vs: NodeSpec[] = [...platform, ['vs', 'vector-search']];
  it('Vector Search with an embedding model is a valid retrieval design without an LLM', () => {
    const a = design([...vs, ['emb', 'model-serving', { purpose: 'embedding', billing: 'pay-per-token', inputTokensMillions: 5 }]], [['delta', 'vs'], ['uc', 'vs']]);
    expect(finding(a, 'dependency:vs:embedding-inference')?.severity).toBe('passed');
    expect(findings(a).some((f) => f.id.includes(':llm') && f.severity !== 'passed')).toBe(false);
  });

  it('Vector Search without any embedding model is flagged', () => {
    expect(finding(design(vs, [['delta', 'vs']]), 'dependency:vs:embedding-inference')?.severity).toBe('warning');
  });

  it('endpoint purpose decides the capability', () => {
    const graphCaps = (props: Record<string, string>) => evaluateArchitecture(design([['ms', 'model-serving', props]])).graph.nodes[0].caps;
    expect(graphCaps({ purpose: 'embedding' }).has('embedding-inference')).toBe(true);
    expect(graphCaps({ purpose: 'embedding' }).has('llm')).toBe(false);
    expect(graphCaps({ purpose: 'llm' }).has('llm')).toBe(true);
    expect(graphCaps({ purpose: 'custom-model' }).has('llm')).toBe(false);
  });

  it('an Azure OpenAI embedding deployment satisfies the same need as a Databricks endpoint', () => {
    const a = design([...vs, ['aoai', 'azure-openai', { modelClass: 'embedding', authMode: 'entra' }]], [['delta', 'vs']]);
    expect(finding(a, 'dependency:vs:embedding-inference')?.severity).toBe('passed');
  });
});

describe('P0.3 pipeline protection of sensitive data', () => {
  const nodes = (piiProtection: string, rawLayerAccess: string): NodeSpec[] => [
    ['ws', 'databricks-workspace'], ['uc', 'unity-catalog'], ['adls', 'adls', { directAccess: 'uc-only' }],
    ['job', 'serverless-compute', { piiProtection }], ['delta', 'delta-lake', { rawLayerAccess }], ['sql', 'dbsql-warehouse'],
  ];
  const links: [string, string][] = [['adls', 'job'], ['job', 'delta'], ['delta', 'sql'], ['uc', 'delta']];

  it('tokenisation in silver with a restricted raw layer is recognised, and its reversibility is explained', () => {
    const a = design(nodes('tokenize', 'restricted'), links, { sensitiveData: true });
    expect(finding(a, 'governance:fga-missing')).toBeUndefined();
    const f = finding(a, 'governance:pipeline-protection');
    expect(f?.severity).toBe('passed');
    expect(f?.what).toMatch(/reversible/);
  });

  it('a raw layer readable by consumers is still flagged', () => {
    expect(finding(design(nodes('mask', 'broad'), links, { sensitiveData: true }), 'governance:raw-exposed')?.severity).toBe('warning');
    expect(finding(design(nodes('mask', 'broad'), links, { sensitiveData: true, regulated: true }), 'governance:raw-exposed')?.severity).toBe('error');
  });

  it('an undecided raw-layer access is a decision', () => {
    expect(finding(design(nodes('mask', 'unknown'), links, { sensitiveData: true }), 'governance:raw-access')?.severity).toBe('unknown');
  });

  it('no protection anywhere is still the original finding', () => {
    expect(finding(design(nodes('none', 'restricted'), links, { sensitiveData: true }), 'governance:fga-missing')?.severity).toBe('warning');
  });

  it('a query-time mask does not cover direct storage access', () => {
    const a = design([['ws', 'databricks-workspace'], ['uc', 'unity-catalog', { rowFilters: true, columnMasks: true }], ['adls', 'adls', { directAccess: 'broad' }]], [], { sensitiveData: true });
    expect(finding(a, 'governance:fga')?.severity).toBe('passed');
    expect(finding(a, 'governance:storage-bypass')?.severity).toBe('warning');
  });
});

describe('P0.4 retention: unset, zero and positive are different', () => {
  const lake = (retentionYears?: number): NodeSpec[] => [['adls', 'adls', { retentionYears }]];
  it('retention 0 with storage unset raises nothing', () => {
    expect(ids(design(lake(), [], { retentionYears: 0 }), 'retention:')).toEqual([]);
  });
  it('a 7-year requirement with 3-year storage is a data-loss warning', () => {
    const f = finding(design(lake(3), [], { retentionYears: 7 }), 'retention:period');
    expect(f?.severity).toBe('warning');
    expect(f?.basis).toBe('requirement');
  });
  it('a stated requirement with storage unset is a decision', () => {
    expect(finding(design(lake(), [], { retentionYears: 7 }), 'retention:storage-unset')?.severity).toBe('unknown');
  });
  it('storage kept longer than required is surfaced as a trade-off', () => {
    expect(finding(design(lake(5), [], { retentionYears: 2 }), 'retention:longer:adls')?.severity).toBe('recommendation');
    expect(finding(design(lake(5), [], { retentionYears: 0 }), 'retention:longer:adls')?.what).toMatch(/no retention requirement/);
  });
  it('an unstated requirement on an audited workload asks for a decision', () => {
    expect(finding(design(lake(3), [], { retentionYears: null, auditability: true }), 'retention:requirement-unset')?.severity).toBe('unknown');
  });
  it('a long time-travel window never counts as retention', () => {
    const a = design([...lake(), ['delta', 'delta-lake', { timeTravelDays: 365 }]], [], { retentionYears: 1 });
    expect(finding(a, 'retention:period')).toBeUndefined();
    expect(finding(a, 'retention:storage-unset')?.severity).toBe('unknown');
  });
});

describe('P4 token-priced models disclose missing usage', () => {
  it('pay-per-token with no token volume is incomplete, not cheap', () => {
    const cost = calculateCost(design([['llm', 'model-serving', { purpose: 'llm', billing: 'pay-per-token' }]]));
    expect(cost.incomplete).toHaveLength(1);
    expect(cost.components[0].incomplete).toMatch(/Token volume/);
  });
  it('input and output tokens drive the estimate', () => {
    const a = design([['llm', 'model-serving', { purpose: 'llm', billing: 'pay-per-token', modelTier: 'frontier', inputTokensMillions: 10, outputTokensMillions: 2 }]]);
    a.settings.environments = ['prod'];
    const cost = calculateCost(a);
    expect(cost.incomplete).toEqual([]);
    expect(cost.total).toBeCloseTo(10 * 3 + 2 * 15, 6);
  });
});

describe('P0.5 import is versioned and lossless for known content', () => {
  it('migrates a version 1 file and explains what changed', () => {
    const v1 = { schemaVersion: 1, nodes: [{ id: 'l', type: 'adls', position: { x: 0, y: 0 }, props: {} }], edges: [], profile: { retentionYears: 0 } };
    const r = parseArchitectureJSON(JSON.stringify(v1));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.architecture.schemaVersion).toBe(2);
    expect(r.architecture.profile.retentionYears).toBeNull();
    expect(r.report.fromVersion).toBe(1);
    expect(r.report.migrated.join(' ')).toMatch(/retention/i);
  });

  it('round-trips nodes, edges, zones, environments, profile and settings', () => {
    const a = referenceLakehouse();
    const r = parseArchitectureJSON(toJSON(a, evaluateArchitecture(a)));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.architecture.nodes).toEqual(a.nodes);
    expect(r.architecture.edges).toEqual(a.edges);
    expect(r.architecture.annotations).toEqual(a.annotations);
    expect(r.architecture.settings).toEqual(a.settings);
    expect(r.architecture.profile).toEqual(a.profile);
    expect(r.report.unsupported).toEqual([]);
    expect(r.report.invalidValues).toEqual([]);
  });

  it('ignores derived values in the file: score and cost are recomputed', () => {
    const a = referenceLakehouse();
    const env = JSON.parse(toJSON(a, evaluateArchitecture(a)));
    env.summary.score = 5;
    const r = parseArchitectureJSON(JSON.stringify(env));
    expect(r.ok && evaluateArchitecture(r.architecture).score.overall).toBe(evaluateArchitecture(a).score.overall);
  });
});

describe('reference design stays coherent', () => {
  it('has no errors and no open decisions', () => {
    const ev = evaluateArchitecture(referenceLakehouse());
    expect(ev.validation.counts.error).toBe(0);
    expect(ev.validation.counts.unknown).toBe(0);
    expect(ev.score.coverage.confidence).toBe('high');
  });
});
