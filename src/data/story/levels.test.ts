import { describe, expect, it } from 'vitest';
import type { Architecture } from '../../types';
import type { Level, Text } from '../../types/story';
import { getComponent } from '../components';
import { evaluateArchitecture } from '../../engine/evaluate';
import { scoreLevel } from '../../engine/story/scoring';
import { createArchitectureStore } from '../../store/architecture-store';
import { CHARACTERS } from './characters';
import { STORY_LEVEL_COUNT } from './count';
import { LEVELS, availableSettings, availableTypes, getLevel, nextLevel } from './index';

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
    expect(nextLevel('L05')?.id).toBe('L06');
    expect(nextLevel(LEVELS.at(-1)!.id)).toBeUndefined();
    expect(getLevel('L03')?.title.en).toBe('Someone has to go get it');
  });
});

describe('levels accept other valid designs and reject wrong ones', () => {
  type Edit = (a: Architecture) => void;
  const score = (id: string, edit: Edit) => {
    const level = getLevel(id)!;
    const design = structuredClone(level.reference);
    edit(design);
    return scoreLevel(level, design);
  };
  const drop = (a: Architecture, ...ids: string[]) => {
    a.nodes = a.nodes.filter((n) => !ids.includes(n.id));
    a.edges = a.edges.filter((e) => !ids.includes(e.source) && !ids.includes(e.target));
  };
  const link = (a: Architecture, source: string, target: string) => a.edges.push({ id: `${source}->${target}`, source, target });
  const node = (a: Architecture, id: string) => a.nodes.find((n) => n.id === id)!;

  it('separate fragments that each look right do not add up to a pipeline', () => {
    for (const id of ['L08', 'L09', 'L10']) {
      const r = score(id, (a) => {
        a.edges = a.edges.filter((e) => e.id !== 'raw->clean');
        a.nodes.push({ ...structuredClone(node(a, 'raw')), id: 'empty', label: 'Empty' });
        link(a, 'empty', 'clean');
      });
      expect(r.status, id).toBe('failed');
    }
    for (const id of ['L04', 'L05']) {
      const r = score(id, (a) => {
        a.edges = a.edges.filter((e) => e.source !== 'compute');
        a.nodes.push({ ...structuredClone(node(a, 'compute')), id: 'other' });
        link(a, 'other', 'table');
      });
      expect(r.failedGoals, id).toEqual(['table']);
    }
  });

  it('two schedulers that do not wait for each other are not one job', () => {
    const r = score('L10', (a) => { a.edges = a.edges.filter((e) => e.id !== 'job->load'); link(a, 'adf', 'load'); });
    expect(r.status).toBe('passed');
    expect(r.goals.find((g) => g.id === 'one-job')?.met).toBe(false);
  });

  it('totals that also read the raw table fail', () => {
    expect(score('L07', (a) => link(a, 'raw', 'summarise')).failedGoals).toEqual(['gold']);
  });

  it('level 3 needs the file exports to stay connected', () => {
    expect(score('L03', (a) => { a.edges = a.edges.filter((e) => e.source !== 'till'); }).failedGoals).toEqual(['exports']);
  });

  it('level 5 accepts compute that calls the online shop API', () => {
    const r = score('L05', (a) => {
      drop(a, 'adf');
      node(a, 'shop').props.method = 'custom-code';
      a.nodes.push({ ...structuredClone(node(a, 'compute')), id: 'fetch' });
      link(a, 'shop', 'fetch');
      link(a, 'fetch', 'lake');
    });
    expect(r).toMatchObject({ status: 'passed', grade: 'S' });
  });

  it('Data Factory may start the steps instead of Lakeflow Jobs', () => {
    const r = score('L10', (a) => {
      drop(a, 'job');
      for (const step of ['load', 'clean', 'summarise']) link(a, 'adf', step);
    });
    expect(r).toMatchObject({ status: 'passed', grade: 'S' });
  });

  it('a compute step may call the new API instead of Data Factory', () => {
    const r = score('L10', (a) => {
      a.edges = a.edges.filter((e) => e.source !== 'repairs');
      node(a, 'repairs').props.method = 'custom-code';
      const fetch = structuredClone(node(a, 'load'));
      a.nodes.push({ ...fetch, id: 'fetch', label: 'Fetch' });
      for (const [s, d] of [['repairs', 'fetch'], ['fetch', 'lake'], ['job', 'fetch']]) link(a, s, d);
    });
    expect(r).toMatchObject({ status: 'passed', grade: 'S' });
  });

  it('Merge is as safe to run twice as Overwrite', () => {
    expect(score('L09', (a) => { for (const n of a.nodes) if (n.props.writeMode) n.props.writeMode = 'merge'; })).toMatchObject({ grade: 'S' });
  });

  it('a table connected straight to a table is not a step', () => {
    const r = score('L06', (a) => { drop(a, 'clean'); link(a, 'raw', 'cleaned'); });
    expect(r.failedGoals).toEqual(['silver']);
  });

  it('turning retries off does not make the loads safe, and costs points once they are', () => {
    expect(score('L09', (a) => { node(a, 'load').props.writeMode = 'append'; node(a, 'job').props.retries = 0; }).failedGoals).toEqual(['rerun-safe']);
    const r = score('L09', (a) => { node(a, 'job').props.retries = 0; });
    expect(r.status).toBe('passed');
    expect(r.goals.find((g) => g.id === 'retries')?.met).toBe(false);
  });

  it('an API drawn straight into storage does not count as fetched', () => {
    const r = score('L10', (a) => { a.edges = a.edges.filter((e) => e.source !== 'repairs'); link(a, 'repairs', 'lake'); });
    expect(r.failedGoals).toEqual(['all-land']);
  });
});

describe('Chapter 2 can be won in the editor by doing what the last hints say', () => {
  /** Plays a level through the store the canvas uses. New components keep their default settings until set. */
  const play = (id: string) => {
    const store = createArchitectureStore(structuredClone(getLevel(id)!.start!));
    const s = store.getState;
    return {
      add: (type: string) => {
        const before = new Set(s().arch.nodes.map((n) => n.id));
        s().addNode(type);
        return s().arch.nodes.find((n) => !before.has(n.id))!.id;
      },
      connect: (...path: string[]) => path.slice(1).forEach((to, i) => s().connect(path[i], to)),
      set: (node: string, key: string, value: string | number) => s().setNodeProp(node, key, value),
      result: () => scoreLevel(getLevel(id)!, s().arch),
    };
  };
  const top = { status: 'passed', grade: 'S', score: 100 };

  it('L06', () => {
    const g = play('L06');
    g.set('raw', 'layer', 'bronze');
    const [step, table] = [g.add('serverless-compute'), g.add('delta-lake')];
    g.connect('raw', step, table);
    g.set(table, 'layer', 'silver');
    g.set(step, 'hoursPerDay', 1);
    expect(g.result()).toMatchObject(top);
  });

  it('L07', () => {
    const g = play('L07');
    const [step, table] = [g.add('serverless-compute'), g.add('delta-lake')];
    g.connect('cleaned', step, table);
    g.set(table, 'layer', 'gold');
    g.set(step, 'hoursPerDay', 1);
    expect(g.result()).toMatchObject(top);
  });

  it('L08', () => {
    const g = play('L08');
    const job = g.add('lakeflow-jobs');
    for (const step of ['load', 'clean', 'summarise']) g.connect(job, step);
    g.set(job, 'jobs', 1);
    expect(g.result()).toMatchObject(top);
  });

  it('L09', () => {
    const g = play('L09');
    for (const step of ['load', 'clean', 'summarise']) g.set(step, 'writeMode', 'overwrite');
    expect(g.result()).toMatchObject(top);
  });

  it('L10', () => {
    const g = play('L10');
    g.connect('repairs', 'adf');
    g.set('repairs', 'method', 'adf');
    const job = g.add('lakeflow-jobs');
    g.set(job, 'jobs', 1);
    let from = 'lake';
    for (const layer of ['bronze', 'silver', 'gold']) {
      const [step, table] = [g.add('serverless-compute'), g.add('delta-lake')];
      g.connect(from, step, table);
      g.connect(job, step);
      g.set(table, 'layer', layer);
      g.set(step, 'writeMode', 'overwrite');
      g.set(step, 'hoursPerDay', 1);
      from = table;
    }
    expect(g.result()).toMatchObject(top);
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

  it('uses only story-only settings the Inspector shows by this level', () => {
    const shown = availableSettings(level.id);
    for (const [name, d] of designs(level)) {
      for (const n of d.nodes) {
        for (const p of getComponent(n.type)!.properties) {
          if (p.scope === 'story' && n.props[p.key] !== undefined) expect(shown, `${name}: ${n.id}.${p.key}`).toContain(p.key);
        }
      }
    }
  });

  it('designs have unique node ids and edges between existing nodes', () => {
    for (const [name, d] of designs(level)) {
      const ids = d.nodes.map((n) => n.id);
      expect(new Set(ids).size, name).toBe(ids.length);
      for (const e of d.edges) expect(ids, `${name}: ${e.id}`).toEqual(expect.arrayContaining([e.source, e.target]));
      // The canvas refuses a second connection between the same two components, in either direction.
      const pairs = d.edges.map((e) => [e.source, e.target].sort().join('|'));
      expect(new Set(pairs).size, name).toBe(pairs.length);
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
