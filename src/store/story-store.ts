import { createStore, useStore, type StoreApi } from 'zustand';
import type { Architecture } from '../types';
import type { Locale, LevelResult } from '../types/story';
import { mergeBest } from '../engine/story/progress';
import { cleanPlayerName, createStorySaveStorage, newSave, type StorySave, type StorySaveStorage } from '../utils/story-save';

/**
 * Story Mode progress: the save, and the actions that change it. Every change is autosaved under
 * `as.story.save`. Confirmation before a load replaces progress is the UI's job (see `planImport`).
 */
export interface StoryState {
  save: StorySave;
  setPlayerName: (name: string) => void;
  goToLevel: (levelId: string) => void;
  /** Keeps the diagram the player is working on, to resume it later. */
  keepDiagram: (levelId: string, diagram: Architecture) => void;
  /** Records a submitted result: the best passing score is kept, failures change nothing but the diagram. */
  recordResult: (result: LevelResult, diagram: Architecture) => void;
  /** Replaces the whole save with a loaded one (already checked and confirmed). */
  replaceSave: (save: StorySave) => void;
  /** Starts over, keeping the player's name and language. */
  reset: () => void;
  setLocale: (locale: Locale) => void;
}

export type StoryStore = StoreApi<StoryState> & {
  /** Writes a pending debounced save now (the page is being hidden or closed). */
  flush: () => void;
};

export function createStoryStore(storage: StorySaveStorage, options: { locale?: Locale; autosaveMs?: number; now?: () => Date } = {}): StoryStore {
  const now = options.now ?? (() => new Date());
  const stamp = (save: StorySave): StorySave => ({ ...save, savedAt: now().toISOString() });

  // Results, loads, resets and settings are written at once; only diagram edits wait for the debounce.
  let immediate = false;
  const store = createStore<StoryState>((set) => {
    const update = (fn: (save: StorySave) => StorySave, now = true) => {
      immediate = now;
      set((s) => ({ save: stamp(fn(s.save)) }));
      immediate = false;
    };
    const withLevel = (save: StorySave, levelId: string, patch: (l: NonNullable<StorySave['levels'][string]>) => NonNullable<StorySave['levels'][string]>): StorySave => ({
      ...save,
      levels: { ...save.levels, [levelId]: patch(save.levels[levelId] ?? {}) },
    });

    return {
      save: storage.load() ?? newSave(options.locale, now()),
      setPlayerName: (name) => update((s) => ({ ...s, playerName: cleanPlayerName(name) })),
      goToLevel: (levelId) => update((s) => ({ ...s, currentLevel: levelId }), false),
      keepDiagram: (levelId, diagram) => update((s) => withLevel(s, levelId, (l) => ({ ...l, diagram })), false),
      recordResult: (result, diagram) =>
        update((s) => {
          const prev = s.levels[result.levelId]?.best;
          const best = mergeBest(prev ? { [result.levelId]: prev } : {}, result)[result.levelId];
          return withLevel(s, result.levelId, (l) => ({ ...l, diagram, ...(best ? { best } : {}) }));
        }),
      replaceSave: (save) => update(() => save),
      reset: () => update((s) => ({ ...newSave(s.settings.locale, now()), playerName: s.playerName })),
      setLocale: (locale) => update((s) => ({ ...s, settings: { ...s.settings, locale } })),
    };
  });

  const delay = options.autosaveMs ?? 300;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const flush = () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    storage.save(store.getState().save);
  };
  store.subscribe((s, prev) => {
    if (s.save === prev.save) return;
    clearTimeout(timer);
    timer = undefined;
    if (immediate || delay <= 0) {
      storage.save(s.save);
      return;
    }
    timer = setTimeout(() => {
      timer = undefined;
      storage.save(store.getState().save);
    }, delay);
  });
  return Object.assign(store, { flush });
}

let globalStoryStore: StoryStore | undefined;

/** The app's story store, created on first use so Free Mode never reads the story save. */
export function getStoryStore(): StoryStore {
  if (!globalStoryStore) {
    const store = createStoryStore(createStorySaveStorage());
    if (typeof window !== 'undefined') window.addEventListener('pagehide', store.flush);
    globalStoryStore = store;
  }
  return globalStoryStore;
}

export function useStory<T>(selector: (s: StoryState) => T): T {
  return useStore(getStoryStore(), selector);
}
