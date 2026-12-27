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

  it('Chapter 3: a rule that only warns, or a second way in, does not stop bad rows', () => {
    expect(score('L11', (a) => { node(a, 'check').props.expectations = false; }).failedGoals).toEqual(['gate']);
    expect(score('L11', (a) => {
      a.nodes.push({ ...structuredClone(node(a, 'load')), id: 'side' });
      for (const [x, y] of [['raw', 'side'], ['side', 'cleaned'], ['job', 'side']]) link(a, x, y);
    }).failedGoals).toEqual(['gate']);
    expect(score('L11', (a) => { node(a, 'check').props.expectationAction = 'fail'; }).failedGoals).toEqual(['gate']);
    expect(score('L11', (a) => Object.assign(node(a, 'check').props, { serverless: false, edition: 'core' })).failedGoals).toEqual(['gate']);
  });

  const extra = (a: Architecture, id: string, like: string, props: Record<string, string | number | boolean> = {}) => {
    const copy = structuredClone(node(a, like));
    a.nodes.push({ ...copy, id, props: { ...copy.props, ...props } });
  };
  const links = (a: Architecture, ...pairs: [string, string][]) => pairs.forEach(([x, y]) => link(a, x, y));

  it('Chapter 3: no route around the rules passes', () => {
    const routes: Record<string, (a: Architecture) => void> = {
      'the totals also read raw data': (a) => links(a, ['raw', 'summarise']),
      'a second pipeline that only warns': (a) => { extra(a, 'side', 'check', { expectationAction: 'warn' }); links(a, ['raw', 'side'], ['side', 'cleaned'], ['job', 'side']); },
      'files straight into the clean table': (a) => { extra(a, 'side', 'load', { writeMode: 'merge' }); links(a, ['lake', 'side'], ['side', 'cleaned'], ['job', 'side']); },
      'through a table with no layer': (a) => { extra(a, 'side', 'load', { writeMode: 'overwrite' }); extra(a, 'loose', 'raw', { layer: 'all' }); links(a, ['raw', 'side'], ['side', 'loose'], ['loose', 'summarise'], ['job', 'side']); },
      'table to table': (a) => links(a, ['raw', 'cleaned']),
    };
    for (const id of ['L11', 'L12', 'L13', 'L14', 'L15']) {
      for (const [name, route] of Object.entries(routes)) expect(score(id, route).status, `${id}: ${name}`).toBe('failed');
    }
  });

  it('Chapter 3: cleaning in one more step is accepted', () => {
    const before = (a: Architecture) => {
      extra(a, 'tidy', 'summarise', { writeMode: 'overwrite' });
      extra(a, 'working', 'raw', { layer: 'all' });
      a.edges = a.edges.filter((e) => !(e.source === 'raw' && e.target === 'check'));
      links(a, ['raw', 'tidy'], ['tidy', 'working'], ['working', 'check'], ['job', 'tidy']);
    };
    for (const id of ['L11', 'L12', 'L13']) expect(score(id, before), id).toMatchObject({ grade: 'S' });
  });

  it('Chapter 3: every step that writes the clean table has to merge', () => {
    const r = score('L13', (a) => { extra(a, 'side', 'check', { writeMode: 'append' }); links(a, ['raw', 'side'], ['side', 'cleaned'], ['job', 'side']); });
    expect(r.failedGoals).toEqual(['merge']);
  });

  it('Chapter 3: overwriting with only the new data fails, and so does a way into the raw table that avoids Auto Loader', () => {
    for (const id of ['L14', 'L15']) {
      for (const step of ['load', 'summarise']) expect(score(id, (a) => { node(a, step).props.writeMode = 'overwrite'; }).failedGoals, id).toEqual(['keeps-rows']);
      expect(score(id, (a) => link(a, 'lake', 'raw')).failedGoals, id).toEqual(['new-files']);
    }
  });

  it('Chapter 3: running without stopping is not a short run', () => {
    expect(score('L11', (a) => { node(a, 'job').props.trigger = 'continuous'; }).grade).not.toBe('S');
    expect(score('L11', (a) => { node(a, 'check').props.mode = 'continuous'; }).grade).not.toBe('S');
  });

  it('level 15 accepts Data Factory for the fetch', () => {
    const r = score('L15', (a) => {
      a.nodes.push({ ...structuredClone(node(a, 'lake')), id: 'copy', type: 'adf', props: {} });
      a.edges = a.edges.filter((e) => e.source !== 'supplier');
      links(a, ['supplier', 'copy'], ['copy', 'lake']);
    });
    expect(r).toMatchObject({ grade: 'S' });
  });

  it('Chapter 3: rejected rows must not feed the totals', () => {
    expect(score('L12', (a) => link(a, 'rejected', 'totals')).failedGoals).toEqual(['quarantine']);
    expect(score('L12', (a) => link(a, 'rejected', 'summarise')).failedGoals).toEqual(['quarantine']);
  });

  it('Chapter 3: Append without Auto Loader is not safe, and reading all the files as well is not incremental', () => {
    expect(score('L13', (a) => { node(a, 'load').props.writeMode = 'append'; }).failedGoals).toEqual(['runs-alone']);
    expect(score('L14', (a) => link(a, 'lake', 'load')).failedGoals).toContain('new-files');
  });

  it('Chapter 3: pipelines may do every step', () => {
    for (const id of ['L13', 'L14', 'L15']) {
      const r = score(id, (a) => {
        for (const step of ['load', 'summarise']) {
          const n = node(a, step);
          n.type = 'lakeflow-pipelines';
          n.props = { ...structuredClone(node(a, 'check').props), writeMode: 'append' };
        }
      });
      expect(r, id).toMatchObject({ status: 'passed', grade: 'S' });
    }
  });

  it('Chapter 4: the dashboard shows only finished tables, through a warehouse', () => {
    expect(score('L16', (a) => link(a, 'cleaned', 'warehouse')).failedGoals).toEqual(['serve']);
    expect(score('L16', (a) => link(a, 'rejected', 'board')).failedGoals).toEqual(['serve']);
    expect(score('L16', (a) => { a.edges = a.edges.filter((e) => e.target !== 'warehouse' || e.source !== 'totals'); link(a, 'totals', 'board'); }).failedGoals).toEqual(['serve']);
  });

  it('Chapter 4: Z-order finds rows but needs upkeep, so it passes below S', () => {
    const r = score('L17', (a) => { node(a, 'totals').props.dataLayout = 'zorder'; });
    expect(r.status).toBe('passed');
    expect(r.grade).not.toBe('S');
  });

  it('Chapter 4: a continuous job can keep the pipeline running instead of its own mode', () => {
    const byJob = (hours: number, trigger: string) => score('L18', (a) => {
      const job = { ...structuredClone(getLevel('L18')!.start!.nodes.find((n) => n.id === 'job')!) };
      a.nodes.push({ ...job, props: { ...job.props, trigger } });
      Object.assign(node(a, 'receive').props, { mode: 'triggered', hoursPerDay: hours });
      link(a, 'job', 'receive');
    });
    expect(byJob(24, 'continuous')).toMatchObject({ status: 'passed', grade: 'S' });
    expect(byJob(24, 'schedule').failedGoals).toEqual(['live']);
    expect(byJob(4, 'continuous').failedGoals).toEqual(['live']);
  });

  it('Chapter 4: orders that still wait for a daily step are not live', () => {
    for (const id of ['L18', 'L20']) {
      const r = score(id, (a) => {
        a.edges = a.edges.filter((e) => !(e.source === 'receive' && e.target === 'orders'));
        a.nodes.push({ ...structuredClone(getLevel('L14')!.reference.nodes.find((n) => n.id === 'summarise')!), id: 'daily' });
        link(a, 'raw-orders', 'daily');
        link(a, 'daily', 'orders');
      });
      expect(r.failedGoals, id).toContain('live');
    }
  });

  it('Chapter 4: a scheduled job makes a continuous pipeline run once, and an unrelated continuous job does not help', () => {
    const dailyJob = structuredClone(getLevel('L18')!.start!.nodes.find((n) => n.id === 'job')!);
    expect(score('L18', (a) => { a.nodes.push(dailyJob); link(a, 'job', 'receive'); }).failedGoals).toEqual(['live']);
    expect(score('L20', (a) => link(a, 'job', 'receive')).failedGoals).toContain('live');
    expect(score('L18', (a) => {
      a.nodes.push(dailyJob, { ...dailyJob, id: 'other', props: { ...dailyJob.props, trigger: 'continuous' } });
      Object.assign(node(a, 'receive').props, { mode: 'triggered', hoursPerDay: 24 });
      link(a, 'job', 'receive');
    }).failedGoals).toEqual(['live']);
    for (const id of ['L19', 'L20']) expect(score(id, (a) => { node(a, 'job').props.trigger = 'continuous'; }).status, id).toBe('failed');
  });

  it('Chapter 4: daily steps may also read the live orders', () => {
    expect(score('L20', (a) => link(a, 'raw-orders', 'check'))).toMatchObject({ status: 'passed', grade: 'S' });
    expect(score('L20', (a) => link(a, 'orders', 'summarise'))).toMatchObject({ status: 'passed', grade: 'S' });
  });

  it('Chapter 4: a daily copy before Event Hubs is not live, and Capture keeps the raw events', () => {
    expect(score('L18', (a) => {
      a.edges = a.edges.filter((e) => e.source !== 'shop');
      link(a, 'shop', 'lake');
      link(a, 'lake', 'hub');
    }).failedGoals).toEqual(['live']);
    expect(score('L18', (a) => {
      a.nodes = a.nodes.filter((n) => n.id !== 'raw-orders');
      a.edges = a.edges.filter((e) => e.source !== 'raw-orders' && e.target !== 'raw-orders');
      node(a, 'hub').props.captureEnabled = true;
      link(a, 'hub', 'lake');
    })).toMatchObject({ grade: 'S' });
  });

  it('Chapter 4: running one day a month does not count as saving', () => {
    expect(score('L19', (a) => { node(a, 'load').props.daysPerMonth = 1; }).failedGoals).toEqual(['still-runs']);
    expect(score('L19', (a) => { node(a, 'warehouse').props.daysPerMonth = 1; }).failedGoals).toEqual(['serve']);
    expect(score('L20', (a) => { node(a, 'load').props.daysPerMonth = 1; }).failedGoals).toEqual(['totals']);
  });

  it('level 20 checks the layout of the table that is searched, not of another one', () => {
    expect(score('L20', (a) => {
      node(a, 'orders').props.dataLayout = 'none';
      node(a, 'totals').props.dataLayout = 'clustering';
      a.nodes.push({ ...structuredClone(node(a, 'orders')), id: 'spare', props: { layer: 'gold', dataLayout: 'clustering' } });
      link(a, 'receive', 'spare');
    }).failedGoals).toEqual(['find-order']);
  });

  it('Chapter 4: the budget cannot be met by removing the dashboard or the daily work', () => {
    expect(score('L19', (a) => { a.nodes = a.nodes.filter((n) => n.id !== 'warehouse'); a.edges = a.edges.filter((e) => e.source !== 'warehouse' && e.target !== 'warehouse'); }).failedGoals).toEqual(['serve']);
    expect(score('L20', (a) => { a.edges = a.edges.filter((e) => e.source !== 'load'); }).failedGoals).toEqual(['totals']);
    expect(score('L20', (a) => { node(a, 'receive').props.dbuPerHour = 10; }).failedGoals).toEqual(['budget']);
  });

  it('level 19 accepts serverless instead of clusters', () => {
    const r = score('L19', (a) => {
      for (const id of ['load', 'summarise']) Object.assign(node(a, id), structuredClone(getLevel('L14')!.reference.nodes.find((n) => n.id === id)!));
    });
    expect(r).toMatchObject({ grade: 'S' });
    expect(r.bonus).toContainEqual({ id: 'serverless', met: true });
  });

  it('Chapter 5: arrows have to follow the code, from the repository to what runs', () => {
    const flip = (id: string, from: string, to: string) => score(id, (a) => {
      const e = a.edges.find((x) => x.source === from && x.target === to)!;
      [e.source, e.target] = [to, from];
    }).failedGoals;
    expect(flip('L21', 'repo', 'workspace')).toEqual(['in-git']);
    expect(flip('L22', 'repo', 'ci')).toEqual(['tests']);
    expect(flip('L23', 'ci', 'workspace')).toEqual(['deploy']);
    expect(flip('L24', 'bundle', 'workspace')).toEqual(['bundle']);
  });

  it('Chapter 5: a bundle may point at each job and pipeline, but not at only one of them', () => {
    const to = (...ids: string[]) => score('L24', (a) => {
      a.edges = a.edges.filter((e) => e.source !== 'bundle');
      for (const id of ids) link(a, 'bundle', id);
    });
    expect(to('job', 'daily')).toMatchObject({ grade: 'S' });
    expect(to('job').failedGoals).toEqual(['bundle']);
  });

  /** Adds a second DevOps Pipelines, fed by `from`, that takes over everything the first one deployed. */
  const splitDeploy = (a: Architecture, from: string, tests: boolean) => {
    const ci = node(a, 'ci');
    a.nodes.push({ ...structuredClone(ci), id: 'cd', props: { ...ci.props, automatedTests: tests, approvalGates: true } });
    ci.props.approvalGates = false;
    for (const e of a.edges) if (e.source === 'ci') e.source = 'cd';
    link(a, from, 'cd');
  };

  it.each(['L23', 'L24', 'L25'])('%s: one DevOps Pipelines may test and another one deploy', (id) => {
    // Fed by the repository, the one that deploys does not wait for the other's tests, so it needs its own.
    for (const [from, tests] of [['repo', true], ['ci', true], ['ci', false]] as const) {
      expect(score(id, (a) => splitDeploy(a, from, tests)), `${from}, tests ${tests}`).toMatchObject({ status: 'passed', grade: 'S' });
    }
  });

  it('Chapter 5: the DevOps Pipelines that deploys needs the approval, not the one that tests', () => {
    const r = score('L25', (a) => { splitDeploy(a, 'ci', false); node(a, 'ci').props.approvalGates = true; node(a, 'cd').props.approvalGates = false; });
    expect(r.failedGoals).toEqual(['approval']);
  });

  it('level 22 accepts code that is already deployed by DevOps Pipelines', () => {
    const r = score('L22', (a) => { a.edges = a.edges.filter((e) => !(e.source === 'repo' && e.target === 'workspace')); link(a, 'ci', 'workspace'); });
    expect(r).toMatchObject({ status: 'passed', grade: 'S' });
  });

  it('level 25: no route to the totals avoids the rules', () => {
    expect(score('L25', (a) => link(a, 'rejected', 'totals')).failedGoals).toEqual(['rules-on']);
    expect(score('L25', (a) => link(a, 'till-cordoba', 'totals')).failedGoals).toContain('rules-on');
    expect(score('L25', (a) => { Object.assign(node(a, 'daily').props, { serverless: false, edition: 'core' }); }).failedGoals).toEqual(['rules-on']);
  });

  it('Chapter 5: a workspace that runs nothing does not count', () => {
    const spare = (id: string, from: string) => score(id, (a) => {
      a.nodes.push({ ...structuredClone(node(a, 'workspace')), id: 'spare' });
      a.edges.find((e) => e.source === from && e.target === 'workspace')!.target = 'spare';
    }).failedGoals;
    expect(spare('L21', 'repo')).toEqual(['in-git']);
    expect(spare('L23', 'ci')).toEqual(['deploy']);
    expect(spare('L24', 'bundle')).toEqual(['bundle']);
  });

  it('level 24: a bundle that no DevOps Pipelines deploys does not count', () => {
    const r = score('L24', (a) => {
      a.edges = a.edges.filter((e) => e.source !== 'bundle');
      a.nodes.push({ ...structuredClone(node(a, 'bundle')), id: 'orphan' });
      for (const id of ['job', 'daily']) link(a, 'orphan', id);
    });
    expect(r.failedGoals).toEqual(['bundle']);
  });

  it('Chapter 5: a second repository that nobody tests does not pass', () => {
    const r = score('L24', (a) => { a.nodes.push({ ...structuredClone(node(a, 'repo')), id: 'other' }); link(a, 'other', 'workspace'); });
    expect(r.failedGoals).toEqual(['checked-changes']);
  });

  it('level 24: Data Factory may start the pipeline, with no job to run as anyone', () => {
    const r = score('L24', (a) => {
      a.nodes.push({ ...structuredClone(node(a, 'job')), id: 'adf', type: 'adf', props: {} });
      drop(a, 'job');
      link(a, 'adf', 'daily');
    });
    expect(r.goals.find((g) => g.id === 'no-person')?.met).toBe(true);
  });

  it('Chapter 5: a second repository without reviews does not pass', () => {
    const r = score('L25', (a) => { a.nodes.push({ ...structuredClone(node(a, 'repo')), id: 'other', props: { users: 5, branchPolicies: false } }); });
    expect(r.failedGoals).toEqual(['checked-changes']);
  });

  const met = (r: ReturnType<typeof score>, id: string) => r.goals.find((g) => g.id === id)?.met;
  const unlink = (a: Architecture, from: string, to: string) => { a.edges = a.edges.filter((e) => !(e.source === from && e.target === to)); };

  it('level 26: other secret stores pass, but Data Factory cannot read them', () => {
    for (const store of ['databricks', 'uc-connection']) {
      const r = score('L26', (a) => { node(a, 'orders').props.secretStore = store; drop(a, 'vault'); });
      expect(r, store).toMatchObject({ status: 'passed' });
      expect(met(r, 'one-place'), store).toBe(false);
    }
  });

  it('level 26: a vault that Send orders does not read, or a step that no longer signs in, does not count', () => {
    expect(score('L26', (a) => unlink(a, 'vault', 'orders')).failedGoals).toEqual(['not-in-code']);
    expect(score('L26', (a) => { node(a, 'orders').props.externalCredentials = 'none'; }).failedGoals).toContain('not-in-code');
    expect(met(score('L26', (a) => unlink(a, 'vault', 'adf')), 'one-place')).toBe(false);
  });

  it('Chapter 6 accepts the arrows the canvas accepts in both directions', () => {
    const flip = (id: string, ...pairs: [string, string][]) => score(id, (a) => {
      for (const [from, to] of pairs) { unlink(a, from, to); link(a, to, from); }
    });
    expect(flip('L26', ['vault', 'orders'], ['vault', 'adf'])).toMatchObject({ grade: 'S', score: 100 });
    expect(flip('L29', ['workspace', 'monitor'], ['adf', 'monitor'])).toMatchObject({ grade: 'S', score: 100 });
  });

  it.each(['L26', 'L27', 'L28', 'L29', 'L30'])('%s: the supplier prices have to keep arriving', (id) => {
    expect(score(id, (a) => drop(a, 'adf')).failedGoals).toContain('still-runs');
    expect(score(id, (a) => unlink(a, 'supplier', 'adf')).failedGoals).toEqual(['still-runs']);
  });

  it.each(['L27', 'L28', 'L29'])('%s: the password stays out of the code', (id) => {
    expect(score(id, (a) => { node(a, 'orders').props.secretStore = 'code'; }).failedGoals).toEqual(['still-runs']);
    expect(score(id, (a) => drop(a, 'vault')).failedGoals).toEqual(['still-runs']);
  });

  it('level 26: a Unity Catalog connection that takes its secret from the same Key Vault scores S', () => {
    expect(score('L26', (a) => { node(a, 'orders').props.secretStore = 'uc-connection'; })).toMatchObject({ grade: 'S', score: 100 });
  });

  it('level 27: the starting pipeline runs too long for three environments', () => {
    expect(met(score('L27', (a) => { node(a, 'daily').props.hoursPerDay = 2; }), 'budget')).toBe(false);
  });

  it('level 29: a second Azure Monitor that receives nothing does not count as an alert', () => {
    const r = score('L29', (a) => {
      const real = node(a, 'monitor');
      a.nodes.push({ ...structuredClone(real), id: 'spare' });
      real.props.alertRoute = 'none';
    });
    expect(r.failedGoals).toEqual(['watched']);
  });

  it('level 30: Azure Monitor is created by Terraform too', () => {
    expect(score('L30', (a) => unlink(a, 'terraform', 'monitor')).failedGoals).toEqual(['rebuilt']);
  });

  it('level 27 needs the three environments, and a bundle target for each', () => {
    expect(score('L27', (a) => { a.settings.environments = ['dev', 'prod']; }).failedGoals).toEqual(['three-places']);
    expect(score('L27', (a) => { node(a, 'bundle').props.targets = 2; }).failedGoals).toEqual(['same-code']);
    const shared = score('L27', (a) => { node(a, 'workspace').props.workspaceStrategy = 'shared'; });
    expect(shared).toMatchObject({ status: 'passed' });
    expect(met(shared, 'own-workspaces')).toBe(false);
  });

  it('level 28: Terraform has to run from the pipeline, and create everything in Azure', () => {
    expect(score('L28', (a) => unlink(a, 'ci', 'terraform')).failedGoals).toEqual(['not-a-laptop']);
    expect(score('L28', (a) => { a.nodes.push({ ...structuredClone(node(a, 'terraform')), id: 'laptop' }); link(a, 'laptop', 'catalog'); }).failedGoals).toEqual(['not-a-laptop']);
    for (const id of ['workspace', 'lake', 'vault', 'adf']) expect(score('L28', (a) => unlink(a, 'terraform', id)).failedGoals, id).toEqual(['rebuilt']);
  });

  it('level 29: every part of the alert is needed, and the default log volume is over the budget', () => {
    // The job's own messages are off: with them on, Databricks does not need the logs.
    const quiet = (edit: Edit) => score('L29', (a) => { node(a, 'job').props.notifications = false; edit(a); });
    const change = (props: Record<string, string | number | boolean>) => quiet((a) => { Object.assign(node(a, 'monitor').props, props); });
    expect(change({ diagnosticSettings: false }).failedGoals).toEqual(['watched']);
    expect(change({ alertRules: 0 }).failedGoals).toEqual(['watched']);
    for (const id of ['workspace', 'adf']) expect(quiet((a) => unlink(a, id, 'monitor')).failedGoals, id).toEqual(['watched']);
    expect(met(change({ ingestGBPerDay: 5, retentionDays: 90 }), 'budget')).toBe(false);
  });

  const setOn = (id: string, on: string, props: Record<string, string | number | boolean>) => score(id, (a) => { Object.assign(node(a, on).props, props); });

  it('level 31: tags do not reach serverless compute, and the cluster is over the budget even with a tag', () => {
    expect(setOn('L31', 'daily', { costAttribution: 'none' }).failedGoals).toEqual(['whose-cost']);
    const kept = (costAttribution: string) => {
      const a = structuredClone(getLevel('L31')!.start!);
      for (const id of ['daily', 'orders']) node(a, id).props.costAttribution = 'usage-policy';
      for (const id of ['warehouse', 'mystery']) node(a, id).props.costAttribution = 'tags';
      node(a, 'mystery').props.costAttribution = costAttribution;
      return scoreLevel(getLevel('L31')!, a);
    };
    expect(kept('none').failedGoals).toEqual(['whose-cost']);
    expect(kept('tags').status).toBe('passed');
    expect(met(kept('tags'), 'budget')).toBe(false);
  });

  it('level 31: a pipeline on classic compute takes custom tags, not a usage policy', () => {
    const classic = (costAttribution: string) => score('L31', (a) => {
      Object.assign(node(a, 'daily').props, { serverless: false, costAttribution });
    });
    expect(classic('tags').failedGoals).toEqual([]);
    expect(classic('usage-policy').failedGoals).toEqual(['whose-cost']);
  });

  it('level 32: ABAC policies hide columns too, and deleting a table or the screen is no way out', () => {
    expect(score('L32', (a) => { Object.assign(node(a, 'catalog').props, { columnMasks: false, abacPolicies: true }); })).toMatchObject({ status: 'passed', grade: 'S' });
    expect(setOn('L32', 'catalog', { columnMasks: false }).failedGoals).toEqual(['masked']);
    expect(score('L32', (a) => unlink(a, 'catalog', 'customers')).failedGoals).toContain('masked');
    expect(setOn('L32', 'lake', { directAccess: 'broad' }).failedGoals).toEqual(['side-door']);
    for (const id of ['customers', 'screen', 'warehouse']) expect(score('L32', (a) => drop(a, id)).failedGoals, id).toContain('still-runs');
  });

  it('level 33: zone copies and an untested or missing second region are not enough, and two active regions cost points', () => {
    expect(setOn('L33', 'lake', { redundancy: 'RA-GRS' })).toMatchObject({ status: 'passed', grade: 'S' });
    expect(setOn('L33', 'workspace', { drPattern: 'none' }).failedGoals).toEqual(['second-region']);
    expect(setOn('L33', 'lake', { softDelete: false }).failedGoals).toEqual(['undo']);
    for (const id of ['totals', 'rejected']) expect(setOn('L33', id, { timeTravelDays: 0 }).failedGoals, id).toEqual(['undo']);
    // Time travel does not work on a table with column masks, so Customers is not asked for it.
    expect(setOn('L33', 'customers', { timeTravelDays: 0 })).toMatchObject({ status: 'passed', grade: 'S' });
    expect(met(setOn('L33', 'workspace', { failoverTested: false }), 'rehearsed')).toBe(false);
    const active = setOn('L33', 'workspace', { drPattern: 'active' });
    expect(active.status).toBe('passed');
    expect(met(active, 'one-at-a-time')).toBe(false);
  });

  it('level 34: every part of the private path is needed, and the default sizes are over the budget', () => {
    expect(setOn('L34', 'lake', { storagePublicAccess: 'enabled' }).failedGoals).toEqual(['closed']);
    const gaps: Record<string, string | number | boolean>[] = [{ status: 'pending' }, { privateDns: false }, { storageSubresources: 'dfs' }, { endpoints: 1 }];
    for (const props of gaps) expect(setOn('L34', 'door', props).failedGoals, JSON.stringify(props)).toEqual(['closed']);
    expect(score('L34', (a) => unlink(a, 'door', 'lake')).failedGoals).toEqual(['closed']);
    expect(setOn('L34', 'ncc', { privateEndpoints: 1 }).failedGoals).toEqual(['serverless-inside']);
    expect(met(setOn('L34', 'ncc', { egressPolicy: 'full' }), 'known-addresses')).toBe(false);
    expect(met(setOn('L34', 'door', { endpoints: 6, dataProcessedTB: 10 }), 'budget')).toBe(false);
  });

  it('levels 32 to 34: the fixes of the earlier levels cannot be undone', () => {
    const undone: [string, string, Record<string, string | number | boolean>][] = [
      ['L32', 'daily', { costAttribution: 'none' }],
      ['L33', 'warehouse', { costAttribution: 'none' }],
      ['L33', 'catalog', { columnMasks: false }],
      ['L33', 'screen', { sharing: 'publisher' }],
      ['L33', 'lake', { directAccess: 'broad' }],
      ['L34', 'catalog', { columnMasks: false }],
      ['L34', 'lake', { softDelete: false }],
      ['L34', 'lake', { redundancy: 'LRS' }],
      ['L34', 'workspace', { drPattern: 'none' }],
    ];
    for (const [id, on, props] of undone) expect(setOn(id, on, props).failedGoals, `${id} ${on} ${JSON.stringify(props)}`).toEqual(['still-runs']);
    for (const id of ['L31', 'L32', 'L33', 'L34', 'L35']) {
      for (const gone of ['workspace', 'catalog', 'rejected']) expect(score(id, (a) => drop(a, gone)).failedGoals, `${id} ${gone}`).toContain('still-runs');
    }
  });

  it('chapter 7: rows that break a rule still go to their own table', () => {
    for (const id of ['L31', 'L32', 'L33', 'L34', 'L35']) for (const expectationAction of ['warn', 'drop']) expect(setOn(id, 'daily', { expectationAction }).failedGoals, `${id} ${expectationAction}`).toEqual(['still-runs']);
  });

  it('level 34: another service may have its own private endpoint, and two active regions cost points', () => {
    const second = (to: string) => score('L34', (a) => {
      a.nodes.push({ ...structuredClone(node(a, 'door')), id: 'door-2' });
      Object.assign(node(a, 'door-2').props, { endpoints: 1 });
      link(a, 'door-2', to);
    });
    expect(second('vault').failedGoals).toEqual([]);
    expect(second('lake').failedGoals).toEqual(['closed']);
    expect(met(setOn('L34', 'workspace', { drPattern: 'active' }), 'budget')).toBe(false);
  });

  it('level 35: a warehouse that never stops, or a second active region, costs points', () => {
    expect(met(setOn('L35', 'warehouse', { autoStopMinutes: 0 }), 'budget')).toBe(false);
    expect(met(setOn('L35', 'workspace', { drPattern: 'active' }), 'budget')).toBe(false);
    expect(met(setOn('L35', 'warehouse', { hoursPerDay: 24, daysPerMonth: 30, autoStopMinutes: 0 }), 'budget')).toBe(false);
    expect(setOn('L35', 'catalog', { columnMasks: false }).failedGoals).toEqual(['customers-hidden']);
  });

  // ── Designs the review of the 35 levels found scored wrongly ────────────────

  it('files that land in a storage account nothing reads do not count', () => {
    const astray = (id: string, source: string) => score(id, (a) => {
      a.nodes.push({ ...structuredClone(node(a, 'lake')), id: 'unread' });
      unlink(a, source, 'lake');
      link(a, source, 'unread');
    }).failedGoals;
    expect(astray('L05', 'till-belgrano')).toEqual(['table']);
    expect(astray('L10', 'till-belgrano')).toEqual(['layers']);
    expect(astray('L15', 'supplier')).toEqual(['runs-alone']);
    expect(astray('L25', 'till-cordoba')).toEqual(['all-shops']);
    // In L30 the extra storage account is not created by Terraform either.
    for (const id of ['L26', 'L30']) expect(astray(id, 'adf'), id).toContain('still-runs');
  });

  it.each(['L08', 'L09', 'L10'])('%s: a job that never stops is not a daily job', (id) => {
    const r = score(id, (a) => { node(a, 'job').props.trigger = 'continuous'; });
    expect(r.status).toBe('passed');
    expect(r.grade).not.toBe('S');
  });

  it.each(['L14', 'L15'])('%s: a serverless pipeline that writes the Gold table needs no change data feed', (id) => {
    const byPipeline = (props: Record<string, string | number | boolean>) => score(id, (a) => {
      const n = node(a, 'summarise');
      n.type = 'lakeflow-pipelines';
      n.props = { ...structuredClone(node(a, 'check').props), ...props };
      node(a, 'cleaned').props.changeDataFeed = false;
    });
    expect(byPipeline({})).toMatchObject({ grade: 'S', score: 100 });
    expect(byPipeline({ serverless: false }).failedGoals).toEqual(['changed-rows']);
  });

  it('level 15: prices change several times a day, so one start a day passes below S', () => {
    const r = score('L15', (a) => { node(a, 'job').props.trigger = 'schedule'; });
    expect(r.status).toBe('passed');
    expect(r.grade).toBe('A');
    const byFactory = (runsPerDay: number) => score('L15', (a) => {
      Object.assign(node(a, 'job'), { type: 'adf', props: { runsPerDay } });
    });
    expect(byFactory(4)).toMatchObject({ grade: 'S' });
    expect(met(byFactory(1), 'on-arrival')).toBe(false);
  });

  it('level 18: a large SQL Warehouse, or one that is on all day, costs points', () => {
    for (const props of [{ size: 'L' }, { hoursPerDay: 24 }, { maxClusters: 3 }]) {
      const r = score('L18', (a) => { Object.assign(node(a, 'warehouse').props, props); });
      expect(r.status).toBe('passed');
      expect(met(r, 'live-size'), JSON.stringify(props)).toBe(false);
    }
  });

  it('level 20 accepts a stream on jobs compute that a continuous job keeps running', () => {
    const stream = (props: Record<string, string | number | boolean>, trigger = 'continuous') => score('L20', (a) => {
      Object.assign(node(a, 'receive'), {
        type: 'databricks-compute',
        props: { computeType: 'jobs', workloadType: 'streaming', nodeType: 'D4ds_v5', workers: 1, autoscaling: false, hoursPerDay: 24, daysPerMonth: 30, ...props },
      });
      a.nodes.push({ ...structuredClone(node(a, 'job')), id: 'live-job', props: { jobs: 1, trigger } });
      link(a, 'live-job', 'receive');
    });
    expect(stream({})).toMatchObject({ status: 'passed', grade: 'S', score: 100 });
    expect(stream({ workloadType: 'batch' }).failedGoals).toContain('live');
    expect(stream({ hoursPerDay: 4 }).failedGoals).toContain('live');
    expect(stream({}, 'schedule').failedGoals).toContain('live');
    expect(met(stream({ computeType: 'all-purpose' }), 'nothing-idle')).toBe(false);
  });

  it.each(['L23', 'L24', 'L25'])('%s: a second DevOps Pipelines that deploys without waiting for the tests fails', (id) => {
    const second = (from: string) => score(id, (a) => {
      a.nodes.push({ ...structuredClone(node(a, 'ci')), id: 'cd', props: { ...node(a, 'ci').props, automatedTests: false } });
      link(a, from, 'cd');
      link(a, 'cd', id === 'L23' ? 'workspace' : 'bundle');
    });
    expect(second('repo').failedGoals).toEqual(['checked-changes']);
    expect(second('ci')).toMatchObject({ grade: 'S' });
  });

  it.each(['L29', 'L30'])('%s: messages from the job and an alert on Data Factory need no logs', (id) => {
    const watch = (notifications: boolean, edit: Edit = () => {}) => score(id, (a) => {
      node(a, 'job').props.notifications = notifications;
      node(a, 'monitor').props.diagnosticSettings = false;
      unlink(a, 'workspace', 'monitor');
      edit(a);
    });
    expect(watch(true)).toMatchObject({ grade: 'S', score: 100 });
    expect(watch(false).failedGoals).toEqual(['watched']);
    expect(watch(true, (a) => unlink(a, 'adf', 'monitor')).failedGoals).toEqual(['watched']);
    expect(watch(true, (a) => { node(a, 'monitor').props.alertRules = 0; }).failedGoals).toEqual(['watched']);
  });

  it('a source with its own storage and its own table is not in the result', () => {
    const apart = (id: string, source: string, step: string, table: string) => score(id, (a) => {
      extra(a, 'lake-2', 'lake');
      extra(a, 'step-2', step, { writeMode: 'merge' });
      extra(a, 'table-2', table, id === 'L05' ? {} : { layer: 'bronze' });
      unlink(a, source, 'lake');
      links(a, [source, 'lake-2'], ['lake-2', 'step-2'], ['step-2', 'table-2']);
      if (id !== 'L05') link(a, 'job', 'step-2');
    }).failedGoals;
    expect(apart('L05', 'till-belgrano', 'compute', 'table')).toEqual(['table']);
    expect(apart('L10', 'till-belgrano', 'load', 'raw')).toEqual(['layers']);
    expect(apart('L15', 'supplier', 'load', 'raw')).toContain('runs-alone');
    expect(apart('L25', 'till-cordoba', 'daily', 'totals')).toEqual(['all-shops']);
  });

  it.each(['L14', 'L15'])('%s: a pipeline on the side does not hide a step that recalculates everything', (id) => {
    const r = score(id, (a) => {
      node(a, 'cleaned').props.changeDataFeed = false;
      extra(a, 'side', 'check');
      extra(a, 'side-gold', 'totals');
      links(a, ['cleaned', 'side'], ['side', 'side-gold'], ['job', 'side']);
    });
    expect(r.failedGoals).toEqual(['changed-rows']);
  });

  it('level 20: a stream may append from the raw table, but not overwrite the orders', () => {
    const cluster = { computeType: 'jobs', workloadType: 'streaming', nodeType: 'D4ds_v5', workers: 1, autoscaling: false, hoursPerDay: 24, daysPerMonth: 30 };
    const second = (writeMode: string) => score('L20', (a) => {
      node(a, 'receive').props.dbuPerHour = 1;
      a.nodes.push({ ...structuredClone(node(a, 'receive')), id: 'stream', type: 'databricks-compute', props: { ...cluster, writeMode } });
      a.nodes.push({ ...structuredClone(node(a, 'job')), id: 'live-job', props: { jobs: 1, trigger: 'continuous' } });
      unlink(a, 'receive', 'orders');
      links(a, ['raw-orders', 'stream'], ['stream', 'orders'], ['live-job', 'stream']);
    });
    expect(second('append').failedGoals).toEqual([]);
    expect(second('overwrite').failedGoals).toContain('live');
  });

  it('level 15 accepts Data Factory that copies the files and then starts the job', () => {
    const r = score('L15', (a) => {
      a.nodes.push({ ...structuredClone(node(a, 'lake')), id: 'copy', type: 'adf', props: { runsPerDay: 4 } });
      node(a, 'job').props.trigger = 'schedule';
      unlink(a, 'supplier', 'lake');
      links(a, ['supplier', 'copy'], ['copy', 'lake'], ['copy', 'job']);
    });
    expect(r).toMatchObject({ grade: 'S', score: 100 });
  });

  it.each(['L29', 'L30'])('%s: an alert on Data Factory covers the steps it starts, and no logs means no record of the vault', (id) => {
    const r = score(id, (a) => {
      drop(a, 'job');
      for (const step of ['daily', 'orders']) link(a, 'adf', step);
      unlink(a, 'workspace', 'monitor');
    });
    expect(r.failedGoals).not.toContain('watched');
    const record = (diagnosticSettings: boolean) => score(id, (a) => { node(a, 'monitor').props.diagnosticSettings = diagnosticSettings; link(a, 'vault', 'monitor'); }).bonus.find((b) => b.id === 'vault-logs')?.met;
    expect([record(true), record(false)]).toEqual([true, false]);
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

describe('Chapters 2 to 7 can be won in the editor by doing what the last hints say', () => {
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
      remove: (node: string) => s().removeNodes([node]),
      disconnect: (from: string, to: string) => s().removeEdges(s().arch.edges.filter((e) => e.source === from && e.target === to).map((e) => e.id)),
      set: (node: string, key: string, value: string | number | boolean) => s().setNodeProp(node, key, value),
      environments: (...envs: string[]) => s().setEnvironments(envs),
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

  it('L11', () => {
    const g = play('L11');
    g.remove('clean');
    const pipe = g.add('lakeflow-pipelines');
    g.connect('raw', pipe, 'cleaned');
    g.set(pipe, 'expectationAction', 'drop');
    g.connect('job', pipe);
    g.set(pipe, 'hoursPerDay', 1);
    expect(g.result()).toMatchObject(top);
  });

  it('L12', () => {
    const g = play('L12');
    g.set('check', 'expectationAction', 'quarantine');
    const table = g.add('delta-lake');
    g.set(table, 'layer', 'quarantine');
    g.connect('check', table);
    expect(g.result()).toMatchObject(top);
  });

  it('L13', () => {
    const g = play('L13');
    g.set('check', 'writeMode', 'merge');
    expect(g.result()).toMatchObject(top);
  });

  it('L14', () => {
    const g = play('L14');
    g.disconnect('lake', 'load');
    const loader = g.add('auto-loader');
    g.connect('lake', loader, 'load');
    g.set('cleaned', 'changeDataFeed', true);
    g.set('load', 'writeMode', 'append');
    g.set('summarise', 'writeMode', 'merge');
    for (const step of ['load', 'summarise']) g.set(step, 'hoursPerDay', 1);
    expect(g.result()).toMatchObject(top);
  });

  it('L15', () => {
    const g = play('L15');
    g.connect('supplier', 'lake');
    const [loader, load, bronze] = [g.add('auto-loader'), g.add('serverless-compute'), g.add('delta-lake')];
    g.set(bronze, 'layer', 'bronze');
    g.connect('lake', loader, load, bronze);
    const [pipe, silver, rejected] = [g.add('lakeflow-pipelines'), g.add('delta-lake'), g.add('delta-lake')];
    g.set(silver, 'layer', 'silver');
    g.set(rejected, 'layer', 'quarantine');
    g.connect(bronze, pipe, silver);
    g.connect(pipe, rejected);
    g.set(pipe, 'expectationAction', 'quarantine');
    g.set(pipe, 'writeMode', 'merge');
    const [sum, gold] = [g.add('serverless-compute'), g.add('delta-lake')];
    g.set(gold, 'layer', 'gold');
    g.connect(silver, sum, gold);
    g.set(silver, 'changeDataFeed', true);
    g.set(sum, 'writeMode', 'merge');
    const job = g.add('lakeflow-jobs');
    g.set(job, 'jobs', 1);
    g.set(job, 'trigger', 'file-arrival');
    for (const step of [load, pipe, sum]) { g.connect(job, step); g.set(step, 'hoursPerDay', 1); }
    expect(g.result()).toMatchObject(top);
  });

  it('L16', () => {
    const g = play('L16');
    const [warehouse, board] = [g.add('dbsql-warehouse'), g.add('aibi-dashboards')];
    g.connect('totals', warehouse, board);
    g.set(warehouse, 'size', '2XS');
    g.set(warehouse, 'maxClusters', 1);
    expect(g.result()).toMatchObject(top);
  });

  it('L17', () => {
    const g = play('L17');
    g.set('totals', 'dataLayout', 'clustering');
    g.set('totals', 'predictiveOptimization', true);
    expect(g.result()).toMatchObject(top);
  });

  it('L18', () => {
    const g = play('L18');
    g.remove('adf');
    g.remove('job');
    const hub = g.add('event-hubs');
    g.connect('shop', hub, 'receive');
    g.set('receive', 'mode', 'continuous');
    const events = g.add('delta-lake');
    g.set(events, 'layer', 'bronze');
    g.connect('receive', events);
    g.set(hub, 'throughputUnits', 1);
    g.set('receive', 'dbuPerHour', 2);
    expect(g.result()).toMatchObject(top);
  });

  it('L19', () => {
    const g = play('L19');
    for (const step of ['load', 'summarise']) { g.set(step, 'computeType', 'jobs'); g.set(step, 'hoursPerDay', 1); }
    g.set('warehouse', 'size', '2XS');
    g.set('warehouse', 'hoursPerDay', 4);
    g.set('warehouse', 'autoStopMinutes', 10);
    expect(g.result()).toMatchObject(top);
  });

  it('L20', () => {
    const g = play('L20');
    const [hub, pipe, orders] = [g.add('event-hubs'), g.add('lakeflow-pipelines'), g.add('delta-lake')];
    const [warehouse, board, events] = [g.add('dbsql-warehouse'), g.add('aibi-dashboards'), g.add('delta-lake')];
    g.set(orders, 'layer', 'gold');
    g.connect('shop', hub, pipe, orders, warehouse, board);
    g.set(pipe, 'mode', 'continuous');
    g.set(orders, 'dataLayout', 'clustering');
    g.connect('totals', warehouse);
    g.set('load', 'computeType', 'jobs');
    g.set('load', 'hoursPerDay', 1);
    g.set(pipe, 'dbuPerHour', 2);
    g.set(warehouse, 'size', '2XS');
    g.set(warehouse, 'maxClusters', 1);
    g.set(events, 'layer', 'bronze');
    g.connect(pipe, events);
    expect(g.result()).toMatchObject(top);
  });

  it('L21', () => {
    const g = play('L21');
    const repo = g.add('devops-repos');
    g.connect(repo, 'workspace');
    g.set(repo, 'users', 5);
    expect(g.result()).toMatchObject(top);
  });

  it('L22', () => {
    const g = play('L22');
    g.set('repo', 'branchPolicies', true);
    g.connect('repo', g.add('devops-pipelines'));
    expect(g.result()).toMatchObject(top);
  });

  it('L23', () => {
    const g = play('L23');
    g.connect('ci', 'workspace');
    g.set('ci', 'approvalGates', true);
    expect(g.result()).toMatchObject(top);
  });

  it('L24', () => {
    const g = play('L24');
    g.connect('ci', g.add('asset-bundles'), 'workspace');
    g.set('job', 'runAsServicePrincipal', true);
    expect(g.result()).toMatchObject(top);
  });

  it('L25', () => {
    const g = play('L25');
    g.connect('till-cordoba', 'lake');
    g.set('daily', 'expectationAction', 'quarantine');
    const [repo, ci, bundle] = [g.add('devops-repos'), g.add('devops-pipelines'), g.add('asset-bundles')];
    g.connect(repo, ci, bundle, 'workspace');
    g.set('job', 'runAsServicePrincipal', true);
    g.set(repo, 'users', 5);
    expect(g.result()).toMatchObject(top);
  });
  it('L26', () => {
    const g = play('L26');
    const vault = g.add('key-vault');
    g.connect(vault, 'orders');
    g.connect(vault, 'adf');
    g.set('orders', 'secretStore', 'key-vault');
    expect(g.result()).toMatchObject(top);
  });

  it('L27', () => {
    const g = play('L27');
    g.environments('prod', 'dev', 'test');
    g.set('catalog', 'catalogStrategy', 'per-environment');
    g.set('workspace', 'workspaceStrategy', 'per-environment');
    g.set('bundle', 'targets', 3);
    g.set('daily', 'hoursPerDay', 1);
    expect(g.result()).toMatchObject(top);
  });

  it('L28', () => {
    const g = play('L28');
    g.connect('ci', 'terraform');
    for (const id of ['lake', 'adf', 'vault']) g.connect('terraform', id);
    g.set('terraform', 'remoteState', true);
    g.set('terraform', 'planApproval', true);
    expect(g.result()).toMatchObject(top);
  });

  it('L29', () => {
    const g = play('L29');
    const monitor = g.add('azure-monitor');
    g.connect('workspace', monitor);
    g.connect('adf', monitor);
    g.set(monitor, 'ingestGBPerDay', 0.5);
    g.set(monitor, 'retentionDays', 31);
    g.set('catalog', 'dataQualityMonitoring', true);
    expect(g.result()).toMatchObject(top);
  });

  it('L30', () => {
    const g = play('L30');
    const [vault, terraform, monitor] = [g.add('key-vault'), g.add('terraform'), g.add('azure-monitor')];
    g.connect(vault, 'orders');
    g.connect(vault, 'adf');
    g.set('orders', 'secretStore', 'key-vault');
    g.environments('prod', 'dev', 'test');
    g.set('catalog', 'catalogStrategy', 'per-environment');
    g.set('bundle', 'targets', 3);
    g.connect('ci', terraform);
    for (const id of ['workspace', 'lake', 'adf', vault, monitor]) g.connect(terraform, id);
    g.connect('workspace', monitor);
    g.connect('adf', monitor);
    g.set(monitor, 'ingestGBPerDay', 0.5);
    g.set(monitor, 'retentionDays', 31);
    g.set('catalog', 'dataQualityMonitoring', true);
    expect(g.result()).toMatchObject(top);
  });

  /** Chapter 7: the settings the last hints ask for, one group per goal. */
  type Play = ReturnType<typeof play>;
  const nameCosts = (g: Play) => {
    g.set('daily', 'costAttribution', 'usage-policy');
    g.set('orders', 'costAttribution', 'usage-policy');
    g.set('warehouse', 'costAttribution', 'tags');
  };
  const hideCustomers = (g: Play) => {
    g.set('catalog', 'columnMasks', true);
    g.set('screen', 'sharing', 'viewer');
    g.set('lake', 'directAccess', 'uc-only');
    g.set('catalog', 'groupBasedGrants', true);
    g.connect(g.add('entra-id'), 'workspace');
  };
  const makeRecoverable = (g: Play) => {
    g.set('lake', 'softDelete', true);
    g.set('totals', 'timeTravelDays', 7);
    g.set('lake', 'redundancy', 'GRS');
    g.set('workspace', 'drPattern', 'passive');
  };
  const closeTheDoor = (g: Play) => {
    const [door, ncc] = [g.add('private-link'), g.add('databricks-ncc')];
    g.connect(door, 'lake');
    g.set('lake', 'storagePublicAccess', 'disabled');
    g.connect(ncc, 'workspace');
    g.set(door, 'endpoints', 2);
    g.set(door, 'dataProcessedTB', 1);
    g.set(ncc, 'dataProcessedTB', 1);
    return ncc;
  };

  it('L31', () => {
    const g = play('L31');
    nameCosts(g);
    g.remove('mystery');
    expect(g.result()).toMatchObject(top);
  });

  it('L32', () => {
    const g = play('L32');
    hideCustomers(g);
    expect(g.result()).toMatchObject(top);
  });

  it('L33', () => {
    const g = play('L33');
    makeRecoverable(g);
    g.set('workspace', 'failoverTested', true);
    expect(g.result()).toMatchObject(top);
  });

  it('L34', () => {
    const g = play('L34');
    g.set(closeTheDoor(g), 'egressPolicy', 'restricted');
    expect(g.result()).toMatchObject(top);
  });

  it('L35', () => {
    const g = play('L35');
    nameCosts(g);
    hideCustomers(g);
    makeRecoverable(g);
    closeTheDoor(g);
    g.set('warehouse', 'autoStopMinutes', 10);
    g.set('warehouse', 'hoursPerDay', 4);
    g.set('warehouse', 'daysPerMonth', 22);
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
