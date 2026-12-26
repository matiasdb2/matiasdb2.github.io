import { describe, expect, it } from 'vitest';
import { SCENARIOS, SCENARIO_DIFFICULTIES, getScenario } from '../data/scenarios';
import { evaluateArchitecture } from './evaluate';
import { enterpriseGaps } from './requirements';
import { design } from './test-support/design';
import { REFERENCE, meridian } from './test-support/scenario-references';

describe('scenario difficulty tiers', () => {
  it('has five scenarios per tier', () => {
    for (const d of SCENARIO_DIFFICULTIES) expect(SCENARIOS.filter((s) => s.difficulty === d).map((s) => s.id), d).toHaveLength(5);
  });

  it('Hard scenarios require private networking; Easy and Medium do not', () => {
    const needsPrivate = (s: (typeof SCENARIOS)[number]) => s.requirements.some((r) => r.priority === 'must' && JSON.stringify(r.check).includes('"private-network"'));
    for (const s of SCENARIOS) expect(needsPrivate(s), s.id).toBe(s.difficulty === 'Hard');
  });

  it('Easy scenarios need no networking, streaming or second environment', () => {
    for (const s of SCENARIOS.filter((x) => x.difficulty === 'Easy')) {
      expect(s.profile.streaming, s.id).toBe(false);
      expect(s.profile.sensitiveData, s.id).toBe(false);
      expect(s.profile.requiredEnvironments, s.id).toBe(1);
      const types = s.requirements.flatMap((r) => r.candidates.map((c) => c.type));
      expect(types.filter((t) => ['private-link', 'vnet', 'azure-firewall', 'expressroute-gateway', 'vpn-gateway', 'event-hubs'].includes(t)), s.id).toEqual([]);
    }
  });

  for (const [id, build] of Object.entries(REFERENCE)) {
    it(`${id}: the reference design meets every requirement with no errors or warnings`, () => {
      const scenario = getScenario(id)!;
      const e = evaluateArchitecture(build());
      const unmet = e.validation.requirements.filter((r) => !r.met).map((r) => `${r.id}: ${r.detail}`);
      expect(unmet).toEqual([]);
      const errors = e.validation.findings.filter((f) => f.severity === 'error').map((f) => f.id);
      expect(errors).toEqual([]);
      if (scenario.difficulty !== 'Easy') {
        // Easy leaves CI/CD and monitoring to the enterprise notes; higher levels ask for them.
        const warnings = e.validation.findings.filter((f) => f.severity === 'warning').map((f) => f.id);
        // Private networking is taught at the Hard level, so a Medium design with sensitive data may still be warned about it.
        const allowed = scenario.difficulty === 'Medium' ? ['network:private-missing'] : [];
        expect(warnings.filter((w) => !allowed.includes(w))).toEqual([]);
      }
      expect(e.cost.total).toBeLessThanOrEqual(scenario.budget.monthlyUSD);
      // Budgets are a real constraint: the reference uses a meaningful share of it.
      expect(e.cost.total).toBeGreaterThan(scenario.budget.monthlyUSD * (scenario.difficulty === 'Easy' ? 0.15 : 0.4));
    });
  }

  it('Meridian Bank: three different Private Banking designs pass, a raw copy does not', () => {
    for (const approach of ['aggregates-pushed', 'masked-extract', 'hybrid-orchestration'] as const) {
      const e = evaluateArchitecture(meridian(approach));
      expect(e.validation.requirements.filter((r) => !r.met).map((r) => r.id), approach).toEqual([]);
      expect(e.validation.findings.filter((f) => f.severity === 'error').map((f) => f.id), approach).toEqual([]);
    }
    const raw = evaluateArchitecture(meridian('raw-copy'));
    expect(raw.validation.requirements.find((r) => r.id === 'f-private-banking')?.met).toBe(false);
    expect(raw.validation.findings.map((f) => f.id)).toContain('residency:breach:pb');
  });

  it('Meridian Bank: retail data counts as restricted until the source says otherwise', () => {
    const a = meridian('masked-extract');
    delete a.nodes.find((n) => n.id === 'core')!.props.restricted;
    const e = evaluateArchitecture(a);
    expect(e.validation.findings.map((f) => f.id)).toContain('residency:breach:core');
    expect(e.validation.requirements.find((r) => r.id === 'f-private-banking')?.met).toBe(false);
  });

  it('lists enterprise notes only for what the design leaves out', () => {
    const a = REFERENCE['easy-sharepoint-finance']();
    const e = evaluateArchitecture(a);
    const gaps = enterpriseGaps(getScenario(a.scenarioId)!, { graph: e.graph, arch: a, cost: e.cost }).map((g) => g.id);
    expect(gaps).toContain('ent-private-network');
    expect(gaps).toContain('ent-cicd');
    expect(gaps).toContain('ent-access');

    a.nodes.push(...design([['repos', 'devops-repos'], ['pipes', 'devops-pipelines']]).nodes);
    a.settings.environments = ['dev', 'prod'];
    const e2 = evaluateArchitecture(a);
    expect(enterpriseGaps(getScenario(a.scenarioId)!, { graph: e2.graph, arch: a, cost: e2.cost }).map((g) => g.id)).not.toContain('ent-cicd');
  });
});
