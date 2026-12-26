import { describe, expect, it } from 'vitest';
import type { Architecture } from '../../types';
import type { Goal, Level, LevelResult, StoryCheck } from '../../types/story';
import { parseArchitectureJSON } from '../../utils/exporters';
import { evaluateArchitecture } from '../evaluate';
import { design } from '../test-support/design';
import { evaluateStoryCheck } from './checks';
import { clearedCount, isUnlocked, mergeBest, rankFor, type BestResults } from './progress';
import { gradeFor, scoreLevel } from './scoring';

const T = { en: 'x', es: 'x' };
const check = (c: StoryCheck, a: Architecture, budgetUSD?: number) =>
  evaluateStoryCheck(c, { arch: a, evaluation: evaluateArchitecture(a), budgetUSD });

/** Till export → lake, and a stock export that is not connected yet. */
const twoFiles = (stockLinked: boolean, reversed = false) =>
  design(
    [
      ['till', 'source-sftp'],
      ['stock', 'source-sftp'],
      ['lake', 'adls'],
    ],
    [['till', 'lake'], ...(stockLinked ? [(reversed ? ['lake', 'stock'] : ['stock', 'lake']) as [string, string]] : [])],
  );

describe('story-only settings stay out of Free Mode', () => {
  const plain = () => design([['lake', 'adls'], ['step', 'serverless-compute'], ['table', 'delta-lake']], [['lake', 'step'], ['step', 'table']]);

  it('are not written into new designs, nor filled in or reported on import', () => {
    const a = plain();
    expect(a.nodes.flatMap((n) => Object.keys(n.props)).filter((k) => k === 'layer' || k === 'writeMode')).toEqual([]);
    const parsed = parseArchitectureJSON(JSON.stringify(a));
    if (!parsed.ok) throw new Error('import failed');
    expect(parsed.report.defaultsApplied).toBe(0);
    expect(parsed.architecture.nodes.map((n) => n.props)).toEqual(a.nodes.map((n) => n.props));
  });

  it('survive a save and load once Story Mode sets them', () => {
    const a = plain();
    a.nodes[2].props.layer = 'silver';
    const parsed = parseArchitectureJSON(JSON.stringify(a));
    expect(parsed.ok && parsed.architecture.nodes[2].props.layer).toBe('silver');
  });

  it('do not change any finding, cost or score', () => {
    const a = plain();
    const b = plain();
    b.nodes[1].props.writeMode = 'merge';
    b.nodes[2].props.layer = 'gold';
    const [x, y] = [evaluateArchitecture(a), evaluateArchitecture(b)];
    expect(y.validation).toEqual(x.validation);
    expect(y.cost.total).toBe(x.cost.total);
    expect(y.score).toEqual(x.score);
  });
});

describe('story checks', () => {
  it('requirement checks reuse the Free Mode evaluator', () => {
    const a = twoFiles(false);
    expect(check({ kind: 'requirement', check: { type: 'capability', capability: 'lake-storage' } }, a)).toBe(true);
    expect(check({ kind: 'requirement', check: { type: 'capability', capability: 'bi' } }, a)).toBe(false);
  });

  it('a budget requirement uses the level budget, and fails without one', () => {
    const a = twoFiles(true);
    const total = evaluateArchitecture(a).cost.total;
    const budget: StoryCheck = { kind: 'requirement', check: { type: 'budget' } };
    expect(check(budget, a, total + 1)).toBe(true);
    expect(check(budget, a, total - 1)).toBe(false);
    expect(check(budget, a)).toBe(false);
  });

  it('lesson checks follow edges as drawn; selection never counts', () => {
    const a = twoFiles(false);
    expect(check({ kind: 'lesson', check: { kind: 'path', from: ['source-sftp'], to: ['adls'] } }, a)).toBe(true);
    expect(check({ kind: 'lesson', check: { kind: 'edge', from: ['adls'], to: ['source-sftp'] } }, a)).toBe(false);
    expect(check({ kind: 'lesson', check: { kind: 'selected', types: ['adls'] } } as StoryCheck, a)).toBe(false);
  });

  it('each-reaches needs every node of the types to reach the capability', () => {
    const reaches: StoryCheck = { kind: 'each-reaches', from: ['source-sftp'], to: 'lake-storage' };
    expect(check(reaches, twoFiles(false))).toBe(false);
    expect(check(reaches, twoFiles(true))).toBe(true);
    expect(check({ kind: 'each-reaches', from: ['source-rest-api'], to: 'lake-storage' }, twoFiles(true))).toBe(false);
  });

  it('flow needs every step in order, connected directly, with its setting', () => {
    const layered = (links: [string, string][], silver = 'silver') =>
      design([['raw', 'delta-lake', { layer: 'bronze' }], ['step', 'serverless-compute'], ['clean', 'delta-lake', { layer: silver }]], links);
    const table = (layer: string) => ({ types: ['delta-lake'], where: { prop: 'layer', eq: layer } });
    const flow: StoryCheck = { kind: 'flow', steps: [table('bronze'), { types: ['serverless-compute'] }, table('silver')] };
    expect(check(flow, layered([['raw', 'step'], ['step', 'clean']]))).toBe(true);
    expect(check(flow, layered([['raw', 'step'], ['step', 'clean']], 'gold'))).toBe(false);
    expect(check(flow, layered([['raw', 'clean']]))).toBe(false);
    expect(check(flow, layered([['clean', 'step'], ['step', 'raw']]))).toBe(false);
  });

  it('each-linked needs a connection for every node, in the direction drawn', () => {
    const jobs = (links: [string, string][]) => design([['job', 'lakeflow-jobs'], ['a', 'serverless-compute'], ['b', 'serverless-compute']], links);
    const started: StoryCheck = { kind: 'each-linked', types: ['serverless-compute'], from: ['lakeflow-jobs'] };
    expect(check(started, jobs([['job', 'a'], ['job', 'b']]))).toBe(true);
    expect(check(started, jobs([['job', 'a']]))).toBe(false);
    expect(check(started, jobs([['job', 'a'], ['b', 'job']]))).toBe(false);
    expect(check({ kind: 'each-linked', types: ['source-sftp'], to: ['adls'] }, twoFiles(true))).toBe(true);
    expect(check({ kind: 'each-linked', types: ['source-rest-api'], to: ['adf'] }, twoFiles(true))).toBe(false);
  });

  it('idempotent allows Append only when every input is Auto Loader', () => {
    const loads = (writeMode: string, links: [string, string][]) =>
      design([['lake', 'adls'], ['loader', 'auto-loader'], ['step', 'serverless-compute', { writeMode }], ['table', 'delta-lake']], [...links, ['step', 'table']]);
    const safe: StoryCheck = { kind: 'idempotent' };
    expect(check(safe, loads('overwrite', [['lake', 'step']]))).toBe(true);
    expect(check(safe, loads('append', [['lake', 'step']]))).toBe(false);
    expect(check(safe, loads('append', [['lake', 'loader'], ['loader', 'step']]))).toBe(true);
    expect(check(safe, loads('append', [['lake', 'loader'], ['loader', 'step'], ['lake', 'step']]))).toBe(false);
    expect(check(safe, design([['lake', 'adls'], ['step', 'databricks-compute', { writeMode: 'append' }], ['table', 'delta-lake']], [['lake', 'step'], ['step', 'table']]))).toBe(false);
  });

  it('flow can allow other components in between, and no-path finds a route that avoids one', () => {
    const t = (...types: string[]) => ({ types });
    const through = design([['lake', 'adls'], ['loader', 'auto-loader'], ['step', 'serverless-compute'], ['table', 'delta-lake']], [['lake', 'loader'], ['loader', 'step'], ['step', 'table']]);
    const around = design([['lake', 'adls'], ['loader', 'auto-loader'], ['step', 'serverless-compute'], ['table', 'delta-lake']], [['lake', 'loader'], ['loader', 'step'], ['step', 'table'], ['lake', 'step']]);
    expect(check({ kind: 'flow', steps: [t('adls'), t('delta-lake')] }, through)).toBe(false);
    expect(check({ kind: 'flow', loose: true, steps: [t('adls'), t('delta-lake')] }, through)).toBe(true);
    const only: StoryCheck = { kind: 'no-path', from: t('adls'), to: t('delta-lake'), except: t('auto-loader') };
    expect(check(only, through)).toBe(true);
    expect(check(only, around)).toBe(false);
  });

  it('count respects min and max', () => {
    const a = twoFiles(true);
    expect(check({ kind: 'count', types: ['source-sftp'], min: 2, max: 2 }, a)).toBe(true);
    expect(check({ kind: 'count', types: ['adls'], max: 0 }, a)).toBe(false);
    expect(check({ kind: 'count', types: ['adf'], min: 1 }, a)).toBe(false);
  });

  it('setting checks some or every node, and fails when there is none', () => {
    const a = design([
      ['a', 'adf', { runsPerDay: 1 }],
      ['b', 'adf', { runsPerDay: 24 }],
    ]);
    const daily = { prop: 'runsPerDay', lte: 1 };
    expect(check({ kind: 'setting', types: ['adf'], condition: daily }, a)).toBe(true);
    expect(check({ kind: 'setting', types: ['adf'], condition: daily, every: true }, a)).toBe(false);
    expect(check({ kind: 'setting', types: ['serverless-compute'], condition: { prop: 'hoursPerDay', lte: 1 } }, a)).toBe(false);
  });

  it('setting checks use resolved defaults for unset properties', () => {
    const a = design([['a', 'adf', { runsPerDay: undefined }]]);
    expect(check({ kind: 'setting', types: ['adf'], condition: { prop: 'runsPerDay', eq: 4 } }, a)).toBe(true);
  });

  it('no-finding matches the rule, the id prefix and the severity floor', () => {
    const direction: StoryCheck = { kind: 'no-finding', ruleId: 'graph-hygiene', idPrefix: 'reversed:', atLeast: 'recommendation' };
    expect(check(direction, twoFiles(true))).toBe(true);
    expect(check(direction, twoFiles(true, true))).toBe(false);
    // A reversed edge is a recommendation, so a warning floor lets it through.
    expect(check({ ...direction, atLeast: 'warning' }, twoFiles(true, true))).toBe(true);
  });

  it('absent, not, all and any combine', () => {
    const a = twoFiles(true);
    const hasLake: StoryCheck = { kind: 'count', types: ['adls'], min: 1 };
    const hasAdf: StoryCheck = { kind: 'count', types: ['adf'], min: 1 };
    expect(check({ kind: 'absent', types: ['adf'] }, a)).toBe(true);
    expect(check({ kind: 'absent', types: ['adls', 'adf'] }, a)).toBe(false);
    expect(check({ kind: 'not', check: hasAdf }, a)).toBe(true);
    expect(check({ kind: 'all', checks: [hasLake, hasAdf] }, a)).toBe(false);
    expect(check({ kind: 'any', checks: [hasLake, hasAdf] }, a)).toBe(true);
    expect(check({ kind: 'all', checks: [] }, a)).toBe(true);
  });
});

const goal = (id: string, category: Goal['category'], c: StoryCheck, mandatory = false, weight = 1): Goal => ({
  id,
  label: T,
  category,
  weight,
  mandatory,
  check: c,
  feedback: T,
  hints: [T, T, T],
});

const level = (overrides: Partial<Level> = {}): Level => ({
  id: 'L02',
  chapter: 1,
  boss: false,
  npc: 'nico',
  title: T,
  concept: T,
  dialogue: { intro: [T], success: [T], failure: [T] },
  unlocked: ['source-sftp', 'adls'],
  goals: [
    goal('both-land', 'flow', { kind: 'each-reaches', from: ['source-sftp'], to: 'lake-storage' }, true),
    goal('direction', 'practice', { kind: 'no-finding', ruleId: 'graph-hygiene', idPrefix: 'reversed:', atLeast: 'recommendation' }, false, 2),
    goal('one-lake', 'practice', { kind: 'count', types: ['adls'], max: 1 }),
  ],
  simplicity: { accepted: [], penaltyPerExtra: 10 },
  bonus: [{ id: 'lrs', label: T, check: { kind: 'setting', types: ['adls'], condition: { prop: 'redundancy', eq: 'LRS' } } }],
  reference: twoFiles(true),
  failedFixture: { design: twoFiles(false), failsGoal: 'both-land' },
  ...overrides,
});

describe('story scoring', () => {
  it('grades by the plan bands', () => {
    expect([100, 95, 94.9, 85, 84, 70, 69, 55, 54.9, 0].map(gradeFor)).toEqual(['S', 'S', 'A', 'A', 'B', 'B', 'C', 'C', 'D', 'D']);
  });

  it('the reference design scores 100 and S; categories with no goals count as met', () => {
    const r = scoreLevel(level(), level().reference);
    expect(r).toMatchObject({ status: 'passed', score: 100, grade: 'S', failedGoals: [] });
    expect(r.categories).toEqual({ flow: { points: 50, max: 50 }, practice: { points: 30, max: 30 }, cost: { points: 20, max: 20 } });
  });

  it('an unmet mandatory goal fails the level, with the breakdown still shown', () => {
    const r = scoreLevel(level(), level().failedFixture.design);
    expect(r.status).toBe('failed');
    expect(r.grade).toBeNull();
    expect(r.failedGoals).toEqual(['both-land']);
    expect(r.categories.flow.points).toBe(0);
    expect(r.score).toBe(50);
  });

  it('splits category points by weight', () => {
    const r = scoreLevel(level(), twoFiles(true, true));
    // Reversed edge: the weight-2 direction goal is lost, the weight-1 goal is kept: 30 × 1/3.
    expect(r.categories.practice.points).toBe(10);
    // Free Mode reads a reversed edge in its effective direction, so stock still reaches the lake.
    expect(r).toMatchObject({ status: 'passed', score: 80, grade: 'B' });
  });

  it('charges each extra component against the cost points, floored at 0, unless accepted', () => {
    const extra = (n: number) => {
      const a = twoFiles(true);
      const b = design([...a.nodes.map((x) => [x.id, x.type] as [string, string]), ...Array.from({ length: n }, (_, i) => [`k${i}`, 'key-vault'] as [string, string])], [
        ['till', 'lake'],
        ['stock', 'lake'],
      ]);
      return b;
    };
    const one = scoreLevel(level(), extra(1));
    expect(one.extras).toEqual({ nodeIds: ['k0'], penalty: 10 });
    expect(one).toMatchObject({ score: 90, grade: 'A' });
    expect(scoreLevel(level(), extra(3)).categories.cost.points).toBe(0);
    expect(scoreLevel(level({ simplicity: { accepted: ['key-vault'], penaltyPerExtra: 10 } }), extra(3)).score).toBe(100);
  });

  it('reports bonus objectives without changing the score', () => {
    const a = twoFiles(true);
    a.nodes.find((n) => n.id === 'lake')!.props.redundancy = 'LRS';
    const r = scoreLevel(level(), a);
    expect(r.bonus).toEqual([{ id: 'lrs', met: true }]);
    expect(r.score).toBe(100);
    expect(scoreLevel(level(), twoFiles(true)).bonus).toEqual([{ id: 'lrs', met: false }]);
  });

  it('is deterministic', () => {
    expect(scoreLevel(level(), twoFiles(true, true))).toEqual(scoreLevel(level(), twoFiles(true, true)));
  });
});

const passed = (levelId: string, score: number): LevelResult => ({
  levelId,
  status: 'passed',
  score,
  grade: gradeFor(score),
  categories: { flow: { points: 50, max: 50 }, practice: { points: 30, max: 30 }, cost: { points: 20, max: 20 } },
  goals: [],
  failedGoals: [],
  extras: { nodeIds: [], penalty: 0 },
  bonus: [],
});

const clearedUpTo = (n: number): BestResults =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [`L${String(i + 1).padStart(2, '0')}`, { score: 60, grade: 'C' as const }]));

describe('story progress', () => {
  it('keeps the best passing result and ignores failures', () => {
    let best: BestResults = {};
    best = mergeBest(best, passed('L01', 72));
    best = mergeBest(best, passed('L01', 60));
    expect(best.L01).toEqual({ score: 72, grade: 'B' });
    best = mergeBest(best, passed('L01', 96));
    expect(best.L01).toEqual({ score: 96, grade: 'S' });
    const failed = { ...passed('L02', 80), status: 'failed' as const, grade: null };
    expect(mergeBest(best, failed)).toBe(best);
  });

  it('opens levels in order: L01 always, each next one after a clear', () => {
    expect(isUnlocked('L01', {})).toBe(true);
    expect(isUnlocked('L02', {})).toBe(false);
    expect(isUnlocked('L02', clearedUpTo(1))).toBe(true);
    expect(isUnlocked('L03', clearedUpTo(1))).toBe(false);
    // A result for a level whose predecessor is not cleared does not open anything past the gap.
    expect(clearedCount({ L01: { score: 60, grade: 'C' }, L03: { score: 60, grade: 'C' } })).toBe(1);
  });

  it('derives the rank from cleared levels', () => {
    expect(rankFor({})).toBe('novice');
    expect(rankFor(clearedUpTo(4))).toBe('novice');
    expect(rankFor(clearedUpTo(5))).toBe('rookie');
    expect(rankFor(clearedUpTo(30))).toBe('architect');
    expect(rankFor(clearedUpTo(34))).toBe('architect');
    expect(rankFor(clearedUpTo(35))).toBe('principal');
  });
});
