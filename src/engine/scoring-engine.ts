import { plural } from './requirements';
/**
 * Scoring engine. Converts validation findings, requirement results and the cost
 * report into a scorecard. The score measures quality, not size: adding components
 * only helps when it resolves findings or requirements, and mandatory failures cap
 * the overall result regardless of how good everything else is.
 */
import type {
  CostReport,
  DimensionScore,
  Finding,
  RequirementResult,
  ScoreCap,
  ScoreDimension,
  Scorecard,
  Severity,
  ValidationReport,
} from '../types';

export const DIMENSIONS: { dimension: ScoreDimension; label: string; weight: number }[] = [
  { dimension: 'requirements', label: 'Requirements coverage', weight: 0.25 },
  { dimension: 'security', label: 'Security & governance', weight: 0.2 },
  { dimension: 'scalability', label: 'Scalability & performance', weight: 0.12 },
  { dimension: 'cost', label: 'Cost efficiency', weight: 0.15 },
  { dimension: 'operations', label: 'Operational simplicity', weight: 0.1 },
  { dimension: 'maintainability', label: 'Maintainability & design integrity', weight: 0.1 },
  { dimension: 'cicd', label: 'CI/CD & deployment maturity', weight: 0.08 },
];

/** Credit each severity contributes to its dimension (passed = full credit). */
export const SEVERITY_CREDIT: Record<Exclude<Severity, 'unknown'>, number> = { passed: 1, recommendation: 0.85, warning: 0.45, error: 0 };

/** Confidence in the score from the share of checks still waiting on a decision. */
export function coverageOf(findings: Finding[]): Scorecard['coverage'] {
  const unknown = findings.filter((f) => f.severity === 'unknown').length;
  const decided = findings.length - unknown;
  const share = findings.length ? unknown / findings.length : 0;
  return { decided, unknown, confidence: share === 0 ? 'high' : share <= 0.1 ? 'medium' : 'low' };
}
const PRIORITY_WEIGHT = { must: 3, should: 2, could: 1 } as const;

function findingsScore(findings: Finding[]): number | null {
  let total = 0;
  let credit = 0;
  for (const f of findings) {
    if (f.severity === 'unknown') continue;
    const w = f.weight ?? 1;
    total += w;
    credit += w * SEVERITY_CREDIT[f.severity];
  }
  return total === 0 ? null : (100 * credit) / total;
}

/** Budget fit: full marks up to 85% utilisation, gentle decline to 100%, steep beyond. */
export function budgetScore(utilization: number): number {
  if (utilization <= 0.85) return 100;
  if (utilization <= 1) return 100 - ((utilization - 0.85) / 0.15) * 20;
  return Math.max(0, 80 - (utilization - 1) * 200);
}

function requirementsScore(reqs: RequirementResult[]): number | null {
  if (!reqs.length) return null;
  let total = 0;
  let met = 0;
  for (const r of reqs) {
    total += PRIORITY_WEIGHT[r.priority];
    if (r.met) met += PRIORITY_WEIGHT[r.priority];
  }
  return (100 * met) / total;
}

export function grade(score: number): Scorecard['grade'] {
  if (score >= 90) return 'Production-ready';
  if (score >= 75) return 'Solid';
  if (score >= 60) return 'Needs work';
  return 'Not viable';
}

export function scoreArchitecture(validation: ValidationReport, cost: CostReport, nodeCount: number): Scorecard {
  const method = [
    'Each validation check contributes to one dimension: passed = 100%, recommendation = 85%, warning = 45%, error = 0%, weighted by importance.',
    'Requirements coverage weights scenario requirements by priority (must 3, should 2, could 1).',
    'Cost efficiency blends budget fit (60%) with cost-related checks (40%) when a budget exists.',
    `The overall score is the weighted average of the dimensions that apply (${DIMENSIONS.map((d) => `${d.label} ${Math.round(d.weight * 100)}%`).join(', ')}).`,
    'Caps then apply: unmet mandatory security requirement → max 55; security error → max 59; any other error → max 74; any unmet mandatory requirement → max 79.',
    'Checks marked "decision needed" are left out of the score. They lower the coverage indicator instead, so a high score with many open decisions reads as less certain.',
  ];

  if (nodeCount === 0) {
    return {
      overall: 0,
      uncapped: 0,
      grade: 'Not started',
      dimensions: DIMENSIONS.map((d) => ({ ...d, score: null, explanation: 'Nothing to assess yet.', passed: 0, issues: 0 })),
      caps: [],
      strengths: [],
      risks: [],
      failedRequirements: validation.requirements.filter((r) => !r.met).map((r) => r.title),
      improvements: ['Add components from the library to start designing.'],
      method,
      coverage: coverageOf([]),
    };
  }

  const byDim = new Map<ScoreDimension, Finding[]>();
  for (const f of validation.findings) byDim.set(f.dimension, [...(byDim.get(f.dimension) ?? []), f]);

  const dimensions: DimensionScore[] = DIMENSIONS.map(({ dimension, label, weight }) => {
    const fs = byDim.get(dimension) ?? [];
    const passed = fs.filter((f) => f.severity === 'passed').length;
    const issues = fs.filter((f) => f.severity !== 'passed' && f.severity !== 'unknown').length;
    let score: number | null;
    let explanation: string;
    if (dimension === 'requirements') {
      score = requirementsScore(validation.requirements);
      const met = validation.requirements.filter((r) => r.met).length;
      explanation = score === null ? 'No scenario requirements (free mode).' : `${met} of ${validation.requirements.length} scenario requirements met, weighted by priority.`;
      return { dimension, label, weight, score, explanation, passed: met, issues: validation.requirements.length - met };
    }
    const fromFindings = findingsScore(fs);
    if (dimension === 'cost' && cost.utilization !== null) {
      const b = budgetScore(cost.utilization);
      score = fromFindings === null ? b : 0.6 * b + 0.4 * fromFindings;
      explanation = `Budget utilisation ${Math.round(cost.utilization * 100)}% (fit ${Math.round(b)}/100) combined with ${plural(fs.length, 'cost check')}.`;
    } else {
      score = fromFindings;
      const open = fs.length - passed - issues;
      explanation = score === null
        ? open ? `${plural(open, 'decision')} needed before this can be assessed.` : 'No checks apply yet.'
        : `${passed} passed, ${plural(issues, 'issue')} across ${plural(fs.length - open, 'check')}${open ? `; ${plural(open, 'decision')} needed` : ''}.`;
    }
    return { dimension, label, weight, score, explanation, passed, issues };
  });

  const applicable = dimensions.filter((d) => d.score !== null);
  const weightSum = applicable.reduce((s, d) => s + d.weight, 0);
  const uncapped = weightSum ? applicable.reduce((s, d) => s + d.weight * (d.score as number), 0) / weightSum : 0;

  const caps: ScoreCap[] = [];
  const unmetMust = validation.requirements.filter((r) => !r.met && r.priority === 'must');
  const securityMust = unmetMust.filter((r) => r.kind === 'security');
  const errors = validation.findings.filter((f) => f.severity === 'error');
  if (securityMust.length) caps.push({ limit: 55, reason: `Mandatory security requirement unmet: ${securityMust.map((r) => r.title).join('; ')}` });
  if (errors.some((f) => f.dimension === 'security')) caps.push({ limit: 59, reason: 'Critical security or governance error present.' });
  if (errors.some((f) => f.dimension !== 'security')) caps.push({ limit: 74, reason: `${errors.filter((f) => f.dimension !== 'security').length} critical architectural error(s).` });
  if (unmetMust.length) caps.push({ limit: 79, reason: `${unmetMust.length} mandatory requirement(s) unmet.` });

  const limit = Math.min(100, ...caps.map((c) => c.limit));
  const overall = Math.round(Math.min(uncapped, limit));

  const issues = validation.findings.filter((f) => f.severity === 'error' || f.severity === 'warning');
  const strengths = validation.findings
    .filter((f) => f.severity === 'passed' && f.ruleId !== 'component-dependencies')
    .sort((a, b) => (b.weight ?? 1) - (a.weight ?? 1))
    .slice(0, 6)
    .map((f) => f.title);
  const improvements = validation.findings
    .filter((f) => f.severity !== 'passed' && f.severity !== 'unknown' && f.fix)
    .slice(0, 6)
    .map((f) => `${f.title}: ${f.fix}`);

  return {
    overall,
    uncapped: Math.round(uncapped),
    grade: grade(overall),
    dimensions,
    caps: caps.filter((c) => c.limit < uncapped),
    strengths,
    risks: issues.slice(0, 6).map((f) => f.title),
    failedRequirements: validation.requirements.filter((r) => !r.met).map((r) => `${r.title} (${r.priority})`),
    improvements,
    method,
    coverage: coverageOf(validation.findings),
  };
}
