import { describe, expect, it } from 'vitest';
import type { Architecture } from '../../types';
import type { Level, Text } from '../../types/story';
import { getComponent } from '../components';
import { evaluateArchitecture } from '../../engine/evaluate';
import { scoreLevel } from '../../engine/story/scoring';
import { CHARACTERS } from './characters';
import { STORY_LEVEL_COUNT } from './count';
import { LEVELS, availableTypes, getLevel, nextLevel } from './index';

/** Every Text in a value, found by shape: an object with string `en` and `es`. */
function texts(value: unknown, path = '', out: [string, Text][] = []): [string, Text][] {
  if (Array.isArray(value)) value.forEach((v, i) => texts(v, `${path}[${i}]`, out));
  else if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (typeof o.en === 'string' && typeof o.es === 'string') out.push([path, o as Text]);
    else for (const [k, v] of Object.entries(o)) if (!['start', 'reference', 'failedFixture'].includes(k)) texts(v, `${path}.${k}`, out);
  }
  return out;
}

const designs = (level: Level): [string, Architecture][] => [
  ...(level.start ? [['start', level.start] as [string, Architecture]] : []),
  ['reference', level.reference],
  ['failedFixture', level.failedFixture.design],
];

describe('Story Mode levels', () => {
  it('are numbered L01, L02… in order, with unique ids', () => {
    expect(LEVELS.map((l) => l.id)).toEqual(LEVELS.map((_, i) => `L${String(i + 1).padStart(2, '0')}`));
  });

  it('match the count the homepage menu shows', () => {
    expect(STORY_LEVEL_COUNT).toBe(LEVELS.length);
  });

  it('end each chapter with exactly one boss, last', () => {
    for (const chapter of new Set(LEVELS.map((l) => l.chapter))) {
      const inChapter = LEVELS.filter((l) => l.chapter === chapter);
      expect(inChapter.filter((l) => l.boss).map((l) => l.id), `chapter ${chapter}`).toEqual([inChapter.at(-1)!.id]);
    }
  });

  it('link the palette and the next level', () => {
    expect(availableTypes('L01')).toEqual(['source-sftp', 'adls']);
    expect(availableTypes('L04')).toEqual([
      'source-sftp', 'adls', 'adf', 'source-rest-api', 'serverless-compute', 'delta-lake', 'databricks-workspace', 'unity-catalog',
    ]);
    expect(availableTypes('L99')).toEqual([]);
    expect(nextLevel('L01')?.id).toBe('L02');
    expect(nextLevel('L05')).toBeUndefined();
    expect(getLevel('L03')?.title.en).toBe('Someone has to go get it');
  });
});

describe.each(LEVELS.map((l) => [l.id, l] as const))('%s', (_id, level) => {
  it('the reference design scores S with every goal met', () => {
    const r = scoreLevel(level, level.reference);
    expect(r.failedGoals).toEqual([]);
    expect(r.goals.filter((g) => !g.met).map((g) => g.id)).toEqual([]);
    expect(r).toMatchObject({ status: 'passed', grade: 'S', score: 100 });
    expect(r.extras.nodeIds).toEqual([]);
  });

  it('the reference design has no Free Mode errors, so the canvas shows none the player cannot fix', () => {
    const errors = evaluateArchitecture(level.reference).validation.findings.filter((f) => f.severity === 'error');
    expect(errors.map((f) => f.id)).toEqual([]);
  });

  it('the failed fixture fails on its named goal and no other mandatory goal', () => {
    const r = scoreLevel(level, level.failedFixture.design);
    expect(r.status).toBe('failed');
    expect(r.failedGoals).toEqual([level.failedFixture.failsGoal]);
  });

  it('the starting design does not already pass', () => {
    if (!level.start) return;
    expect(scoreLevel(level, level.start).status).toBe('failed');
  });

  it('uses only components unlocked by this level, all of them in the catalogue', () => {
    const palette = availableTypes(level.id);
    for (const t of level.unlocked) expect(getComponent(t), t).toBeDefined();
    for (const [name, d] of designs(level)) for (const n of d.nodes) expect(palette, `${name}: ${n.type}`).toContain(n.type);
  });

  it('designs have unique node ids and edges between existing nodes', () => {
    for (const [name, d] of designs(level)) {
      const ids = d.nodes.map((n) => n.id);
      expect(new Set(ids).size, name).toBe(ids.length);
      for (const e of d.edges) expect(ids, `${name}: ${e.id}`).toEqual(expect.arrayContaining([e.source, e.target]));
    }
  });

  it('has text in both languages everywhere, and known speakers', () => {
    const all = texts(level);
    expect(all.length).toBeGreaterThan(10);
    for (const [path, text] of all) {
      expect(text.en.trim(), `${path}.en`).not.toBe('');
      expect(text.es.trim(), `${path}.es`).not.toBe('');
    }
    expect(CHARACTERS[level.npc]).toBeDefined();
    for (const line of [...level.dialogue.intro, ...level.dialogue.success, ...level.dialogue.failure]) {
      if (line.speaker) expect(CHARACTERS[line.speaker], line.speaker).toBeDefined();
    }
  });

  it('has unique goal and bonus ids, positive weights and three hints per goal', () => {
    const ids = level.goals.map((g) => g.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(level.bonus.map((b) => b.id)).size).toBe(level.bonus.length);
    expect(level.goals.some((g) => g.mandatory)).toBe(true);
    for (const g of level.goals) {
      expect(g.weight, g.id).toBeGreaterThan(0);
      expect(g.hints, g.id).toHaveLength(3);
    }
  });
});
