/**
 * Free Mode fingerprint. Story Mode adds settings, checks and a second store, and none of that
 * may change how Free Mode evaluates a design. This test records the evaluation of the reference
 * lakehouse and of every scenario reference design (score, findings, cost, requirements) in a
 * snapshot. If a change moves the snapshot, Free Mode behaviour changed: fix the change, or, if
 * the Free Mode change is intended, update the snapshot in its own reviewed commit.
 */
import { describe, expect, it } from 'vitest';
import type { Architecture } from '../types';
import { referenceLakehouse } from '../data/samples/reference-lakehouse';
import { evaluateArchitecture } from './evaluate';
import { REFERENCE, meridian } from './test-support/scenario-references';

const round = (n: number) => Math.round(n * 100) / 100;

function fingerprint(a: Architecture) {
  const e = evaluateArchitecture(a);
  return {
    score: e.score.overall,
    uncapped: e.score.uncapped,
    grade: e.score.grade,
    dimensions: Object.fromEntries(e.score.dimensions.map((d) => [d.dimension, d.score === null ? null : round(d.score)])),
    findings: e.validation.findings.map((f) => `${f.id}=${f.severity}`).sort(),
    notRequired: e.validation.notRequired.map((n) => n.control).sort(),
    cost: { total: round(e.cost.total), low: round(e.cost.low), high: round(e.cost.high), incomplete: [...e.cost.incomplete].sort() },
    requirements: Object.fromEntries(e.validation.requirements.map((r) => [r.id, r.met])),
  };
}

const DESIGNS: Record<string, () => Architecture> = {
  'reference-lakehouse': referenceLakehouse,
  ...REFERENCE,
  'meridian-aggregates-pushed': () => meridian('aggregates-pushed'),
  'meridian-masked-extract': () => meridian('masked-extract'),
  'meridian-hybrid-orchestration': () => meridian('hybrid-orchestration'),
};

describe('Free Mode fingerprint', () => {
  for (const [id, build] of Object.entries(DESIGNS)) {
    it(`${id} evaluates exactly as recorded`, () => {
      expect(fingerprint(build())).toMatchSnapshot();
    });
  }
});
