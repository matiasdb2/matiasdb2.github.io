/**
 * Story Mode level scoring. Deterministic: the same design always gets the same result.
 *
 * - Any unmet mandatory goal fails the level (grade null), whatever the points.
 * - Otherwise: flow 50, best practice 30, cost 20. Each category's points are split among its goals
 *   by weight; a category with no goals counts as met.
 * - Simplicity is part of the cost 20: each component whose type is neither in the reference design
 *   nor accepted by the level costs `penaltyPerExtra` per component, floored at 0.
 * - Hints are not an input: using them never lowers the score.
 */
import type { Architecture } from '../../types';
import type { CategoryResult, GoalCategory, Grade, Level, LevelResult } from '../../types/story';
import { evaluateArchitecture } from '../evaluate';
import { evaluateStoryCheck, type CheckContext } from './checks';

export const CATEGORY_MAX: Record<GoalCategory, number> = { flow: 50, practice: 30, cost: 20 };

export function gradeFor(score: number): Grade {
  if (score >= 95) return 'S';
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 55) return 'C';
  return 'D';
}

/** Rounds to one decimal, so weights like 1/3 don't leave float noise in saved results. */
const round1 = (n: number) => Math.round(n * 10) / 10;

export function scoreLevel(level: Level, design: Architecture): LevelResult {
  const ctx: CheckContext = { arch: design, evaluation: evaluateArchitecture(design), budgetUSD: level.budgetUSD };

  const goals = level.goals.map((g) => ({ id: g.id, category: g.category, mandatory: g.mandatory, weight: g.weight, met: evaluateStoryCheck(g.check, ctx) }));

  const categories = {} as Record<GoalCategory, CategoryResult>;
  for (const cat of Object.keys(CATEGORY_MAX) as GoalCategory[]) {
    const max = CATEGORY_MAX[cat];
    const inCat = goals.filter((g) => g.category === cat);
    const total = inCat.reduce((s, g) => s + g.weight, 0);
    const earned = inCat.filter((g) => g.met).reduce((s, g) => s + g.weight, 0);
    categories[cat] = { points: total > 0 ? (max * earned) / total : max, max };
  }

  const allowed = new Set([...level.reference.nodes.map((n) => n.type), ...level.simplicity.accepted]);
  const extraNodes = design.nodes.filter((n) => !allowed.has(n.type));
  const penalty = Math.min(categories.cost.points, extraNodes.length * level.simplicity.penaltyPerExtra);
  categories.cost = { ...categories.cost, points: categories.cost.points - penalty };

  for (const cat of Object.keys(categories) as GoalCategory[]) categories[cat].points = round1(categories[cat].points);
  const score = round1(categories.flow.points + categories.practice.points + categories.cost.points);
  const failedGoals = goals.filter((g) => g.mandatory && !g.met).map((g) => g.id);
  const failed = failedGoals.length > 0;

  return {
    levelId: level.id,
    status: failed ? 'failed' : 'passed',
    score,
    grade: failed ? null : gradeFor(score),
    categories,
    goals: goals.map(({ weight: _weight, ...g }) => g),
    failedGoals,
    extras: { nodeIds: extraNodes.map((n) => n.id), penalty: round1(penalty) },
    bonus: level.bonus.map((b) => ({ id: b.id, met: evaluateStoryCheck(b.check, ctx) })),
  };
}
