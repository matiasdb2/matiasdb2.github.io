/**
 * Architectural validation engine.
 *
 * Combines catalogue-declared component dependencies, the generic rule registry and
 * the active scenario's declarative requirements into one ValidationReport.
 */
import type { Architecture, CostReport, Finding, Scenario, Severity, ValidationReport, WorkloadProfile } from '../types';
import { getScenario } from '../data/scenarios';
import { ArchitectureGraph, evaluateDependencies } from './dependency-engine';
import { makePriceFn } from './cost-calculator';
import { evaluateRequirements } from './requirements';
import { RULES, type ValidationRule } from './rules';
import { linkRootCauses } from './root-causes';
import { notRequiredControls } from './not-required';

export const SEVERITY_ORDER: Severity[] = ['error', 'warning', 'recommendation', 'unknown', 'passed'];

export function profileFor(arch: Architecture, scenario: Scenario | undefined = getScenario(arch.scenarioId)): WorkloadProfile {
  return scenario ? scenario.profile : arch.profile;
}

function linkRequirements(findings: Finding[], scenario: Scenario | undefined): Finding[] {
  if (!scenario) return findings;
  return findings.map((f) => {
    if (f.severity === 'passed') return f;
    const affected = scenario.requirements
      .filter((r) => r.tags.some((t) => f.tags.includes(t)))
      .map((r) => ({ id: r.id, title: r.title }));
    return affected.length ? { ...f, affectedRequirements: affected } : f;
  });
}

export function validateArchitecture(
  arch: Architecture,
  cost: CostReport,
  options: { graph?: ArchitectureGraph; rules?: ValidationRule[] } = {},
): ValidationReport {
  const scenario = getScenario(arch.scenarioId);
  const graph = options.graph ?? new ArchitectureGraph(arch);
  const profile = profileFor(arch, scenario);
  const ctx = { arch, scenario, profile, graph, cost, price: makePriceFn(arch.assumptions) };

  const raw: Finding[] = [...evaluateDependencies(graph)];
  for (const rule of options.rules ?? RULES) raw.push(...rule.run(ctx));

  // De-duplicate by id (first wins) and sort by severity.
  const seen = new Set<string>();
  const unique = raw.filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)));
  const findings = linkRootCauses(linkRequirements(unique, scenario)).sort(
    (a, b) => SEVERITY_ORDER.indexOf(a.severity) - SEVERITY_ORDER.indexOf(b.severity),
  );

  const counts: Record<Severity, number> = { error: 0, warning: 0, recommendation: 0, unknown: 0, passed: 0 };
  for (const f of findings) counts[f.severity]++;

  return { findings, requirements: evaluateRequirements(scenario, { graph, arch, cost }), counts, notRequired: notRequiredControls(graph, profile, findings) };
}
