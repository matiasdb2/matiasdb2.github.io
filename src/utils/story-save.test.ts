import { describe, expect, it } from 'vitest';
import type { LevelResult } from '../types/story';
import { gradeFor } from '../engine/story/scoring';
import { design } from '../engine/test-support/design';
import { createStoryStore } from '../store/story-store';
import type { KeyValueStore } from './persistence';
import {
  MAX_SAVE_BYTES,
  STORY_SAVE_KEY,
  bestResults,
  cleanPlayerName,
  createStorySaveStorage,
  newSave,
  parseSave,
  planImport,
  serializeSave,
  type StorySave,
} from './story-save';

const memory = (initial: Record<string, string> = {}): KeyValueStore & { data: Record<string, string> } => {
  const data = { ...initial };
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v), removeItem: (k) => void delete data[k] };
};

const NOW = new Date('2026-12-25T12:00:00.000Z');
const lake = () => design([['till', 'source-sftp'], ['lake', 'adls']], [['till', 'lake']]);

const withProgress = (): StorySave => ({
  ...newSave('es', NOW),
  playerName: 'Ada',
  currentLevel: 'L02',
  levels: { L01: { best: { score: 96, grade: 'S' }, diagram: lake() }, L02: { diagram: lake() } },
});

const result = (levelId: string, score: number, status: 'passed' | 'failed' = 'passed'): LevelResult => ({
  levelId,
  status,
  score,
  grade: status === 'passed' ? gradeFor(score) : null,
  categories: { flow: { points: 0, max: 50 }, practice: { points: 0, max: 30 }, cost: { points: 0, max: 20 } },
  goals: [],
  failedGoals: [],
  extras: { nodeIds: [], penalty: 0 },
  bonus: [],
});

describe('story save file', () => {
  it('round-trips through export and load', () => {
    const save = withProgress();
    const parsed = parseSave(serializeSave(save));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.fromVersion).toBe(1);
    expect(parsed.save.playerName).toBe('Ada');
    expect(parsed.save.currentLevel).toBe('L02');
    expect(parsed.save.settings.locale).toBe('es');
    expect(bestResults(parsed.save)).toEqual({ L01: { score: 96, grade: 'S' } });
    expect(parsed.save.levels.L01?.diagram?.nodes.map((n) => n.id)).toEqual(['till', 'lake']);
    expect(parsed.save.levels.L01?.diagram?.edges).toHaveLength(1);
  });

  it('rejects files that are not JSON, not a save, or too large', () => {
    expect(parseSave('{nope')).toEqual({ ok: false, error: 'not-json' });
    expect(parseSave('[]')).toEqual({ ok: false, error: 'not-a-save' });
    expect(parseSave(JSON.stringify(lake()))).toEqual({ ok: false, error: 'not-a-save' });
    expect(parseSave(JSON.stringify({ schemaVersion: 'one', levels: {} }))).toEqual({ ok: false, error: 'not-a-save' });
    expect(parseSave(' '.repeat(MAX_SAVE_BYTES + 1))).toEqual({ ok: false, error: 'too-large' });
  });

  it('rejects saves from a newer version of the site', () => {
    expect(parseSave(JSON.stringify({ ...newSave(), schemaVersion: 2 }))).toEqual({ ok: false, error: 'newer-version' });
  });

  it('rejects wrong types and says where', () => {
    const bad = (patch: Record<string, unknown>) => parseSave(JSON.stringify({ ...newSave('en', NOW), ...patch }));
    expect(bad({ playerName: 7 })).toMatchObject({ ok: false, error: 'invalid', detail: 'playerName' });
    expect(bad({ currentLevel: 'L36' })).toMatchObject({ error: 'invalid', detail: 'currentLevel' });
    expect(bad({ currentLevel: 'L00' })).toMatchObject({ error: 'invalid', detail: 'currentLevel' });
    expect(bad({ settings: { locale: 'fr' } })).toMatchObject({ error: 'invalid', detail: 'settings.locale' });
    expect(bad({ savedAt: 'yesterday' })).toMatchObject({ error: 'invalid', detail: 'savedAt' });
    expect(bad({ levels: { L99: {} } })).toMatchObject({ error: 'invalid', detail: 'levels.L99' });
    expect(bad({ levels: { L01: { best: { score: 140 } } } })).toMatchObject({ error: 'invalid', detail: 'levels.L01.best' });
    expect(bad({ levels: { L01: { best: { score: '99' } } } })).toMatchObject({ error: 'invalid', detail: 'levels.L01.best' });
    expect(bad({ levels: { L01: { diagram: { nodes: 'x' } } } })).toMatchObject({ error: 'invalid', detail: 'levels.L01.diagram' });
  });

  it('recomputes grades from scores and cleans the player name', () => {
    const parsed = parseSave(JSON.stringify({ ...newSave('en', NOW), playerName: '  <b>Ada</b>\u0007 Lovelace-Delta-Long-Name  ', levels: { L01: { best: { score: 60, grade: 'S' } } } }));
    expect(parsed.ok && parsed.save.levels.L01?.best).toEqual({ score: 60, grade: 'C' });
    // Markup stays plain text (React renders it as text); control characters go; length is capped.
    expect(parsed.ok && parsed.save.playerName).toBe('<b>Ada</b> Lovelace-Delt');
    expect(cleanPlayerName('   ')).toBe('Ada');
  });

  it('plans an import: asks before overwriting progress, offers the file language', () => {
    const file = serializeSave(withProgress());
    const fresh = planImport(file, newSave('es'), 'es');
    expect(fresh.ok && fresh.plan).toMatchObject({ overwrites: false, otherLocale: null });
    const over = planImport(file, withProgress(), 'en');
    expect(over.ok && over.plan).toMatchObject({ overwrites: true, otherLocale: 'es' });
    expect(planImport('{nope', withProgress(), 'en')).toEqual({ ok: false, error: 'not-json' });
  });
});

describe('story save storage', () => {
  it('reads nothing from empty or corrupt storage, and leaves a corrupt save in place', () => {
    expect(createStorySaveStorage(memory()).load()).toBeNull();
    const kv = memory({ [STORY_SAVE_KEY]: '{corrupt' });
    expect(createStorySaveStorage(kv).load()).toBeNull();
    expect(kv.data[STORY_SAVE_KEY]).toBe('{corrupt');
    expect(createStorySaveStorage(null).load()).toBeNull();
    expect(createStorySaveStorage(null).save(newSave())).toBe(false);
  });

  it('survives storage that throws', () => {
    const throwing: KeyValueStore = {
      getItem: () => {
        throw new Error('denied');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {},
    };
    expect(createStorySaveStorage(throwing).load()).toBeNull();
    expect(createStorySaveStorage(throwing).save(newSave())).toBe(false);
  });
});

describe('story store', () => {
  const setup = (initial: Record<string, string> = {}) => {
    const kv = memory(initial);
    const store = createStoryStore(createStorySaveStorage(kv), { autosaveMs: 0, now: () => NOW });
    const stored = () => JSON.parse(kv.data[STORY_SAVE_KEY]) as StorySave;
    return { kv, store, stored };
  };

  it('starts from a new save, and does not write until something changes', () => {
    const { kv, store } = setup();
    expect(store.getState().save).toMatchObject({ playerName: 'Ada', currentLevel: 'L01', levels: {} });
    expect(kv.data[STORY_SAVE_KEY]).toBeUndefined();
  });

  it('autosaves every change and loads it back', () => {
    const { kv, store, stored } = setup();
    store.getState().setPlayerName('Nico');
    store.getState().goToLevel('L03');
    expect(stored()).toMatchObject({ playerName: 'Nico', currentLevel: 'L03' });
    const again = createStoryStore(createStorySaveStorage(kv), { autosaveMs: 0 });
    expect(again.getState().save).toMatchObject({ playerName: 'Nico', currentLevel: 'L03' });
  });

  it('keeps the best passing result; a failure only keeps the diagram', () => {
    const { store, stored } = setup();
    const { recordResult } = store.getState();
    recordResult(result('L01', 72), lake());
    recordResult(result('L01', 60), lake());
    expect(stored().levels.L01?.best).toEqual({ score: 72, grade: 'B' });
    recordResult(result('L01', 98), lake());
    expect(stored().levels.L01?.best).toEqual({ score: 98, grade: 'S' });
    recordResult(result('L02', 40, 'failed'), lake());
    expect(stored().levels.L02).toEqual({ diagram: expect.objectContaining({ nodes: expect.any(Array) }) });
  });

  it('keeps a diagram in progress per level', () => {
    const { store, stored } = setup();
    store.getState().keepDiagram('L02', lake());
    expect(stored().levels.L02?.diagram?.nodes).toHaveLength(2);
  });

  it('replaces the save on load, and resets keeping name and language', () => {
    const { store, stored } = setup();
    store.getState().replaceSave(withProgress());
    expect(stored()).toMatchObject({ currentLevel: 'L02', settings: { locale: 'es' } });
    store.getState().setPlayerName('Rulo');
    store.getState().reset();
    expect(stored()).toMatchObject({ playerName: 'Rulo', currentLevel: 'L01', levels: {}, settings: { locale: 'es' } });
  });

  it('writes results at once and debounces diagram edits until flushed', () => {
    const kv = memory();
    const store = createStoryStore(createStorySaveStorage(kv), { autosaveMs: 10_000, now: () => NOW });
    const stored = () => (kv.data[STORY_SAVE_KEY] ? (JSON.parse(kv.data[STORY_SAVE_KEY]) as StorySave) : undefined);
    store.getState().keepDiagram('L01', lake());
    expect(stored()).toBeUndefined();
    store.getState().recordResult(result('L01', 90), lake());
    expect(stored()?.levels.L01?.best).toEqual({ score: 90, grade: 'A' });
    store.getState().keepDiagram('L02', lake());
    expect(stored()?.levels.L02).toBeUndefined();
    store.flush();
    expect(stored()?.levels.L02?.diagram).toBeDefined();
  });

  it('does not overwrite a corrupt stored save until the player changes something', () => {
    const { kv, store } = setup({ [STORY_SAVE_KEY]: '{corrupt' });
    expect(store.getState().save.levels).toEqual({});
    expect(kv.data[STORY_SAVE_KEY]).toBe('{corrupt');
  });
});
