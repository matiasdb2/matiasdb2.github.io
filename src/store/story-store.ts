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

export type StoryStore = StoreApi<StoryState>;

export function createStoryStore(storage: StorySaveStorage, options: { locale?: Locale; autosaveMs?: number; now?: () => Date } = {}): StoryStore {
  const now = options.now ?? (() => new Date());
  const stamp = (save: StorySave): StorySave => ({ ...save, savedAt: now().toISOString() });

  const store = createStore<StoryState>((set) => {
    const update = (fn: (save: StorySave) => StorySave) => set((s) => ({ save: stamp(fn(s.save)) }));
    const withLevel = (save: StorySave, levelId: string, patch: (l: NonNullable<StorySave['levels'][string]>) => NonNullable<StorySave['levels'][string]>): StorySave => ({
      ...save,
      levels: { ...save.levels, [levelId]: patch(save.levels[levelId] ?? {}) },
    });

    return {
      save: storage.load() ?? newSave(options.locale, now()),
      setPlayerName: (name) => update((s) => ({ ...s, playerName: cleanPlayerName(name) })),
      goToLevel: (levelId) => update((s) => ({ ...s, currentLevel: levelId })),
      keepDiagram: (levelId, diagram) => update((s) => withLevel(s, levelId, (l) => ({ ...l, diagram }))),
      recordResult: (result, diagram) =>
        update((s) => {
          const prev = s.levels[result.levelId]?.best;
          const best = mergeBest(prev ? { [result.levelId]: prev } : {}, result)[result.levelId];
          return withLevel(s, result.levelId, (l) => ({ ...l, diagram, ...(best ? { best } : {}) }));
        }),
      replaceSave: (save) => set({ save: stamp(save) }),
      reset: () => update((s) => ({ ...newSave(s.settings.locale, now()), playerName: s.playerName })),
      setLocale: (locale) => update((s) => ({ ...s, settings: { ...s.settings, locale } })),
    };
  });

  const delay = options.autosaveMs ?? 300;
  let timer: ReturnType<typeof setTimeout> | undefined;
  store.subscribe((s, prev) => {
    if (s.save === prev.save) return;
    if (delay <= 0) {
      storage.save(s.save);
      return;
    }
    clearTimeout(timer);
    timer = setTimeout(() => storage.save(s.save), delay);
  });
  return store;
}

let globalStoryStore: StoryStore | undefined;

/** The app's story store, created on first use so Free Mode never reads the story save. */
export function getStoryStore(): StoryStore {
  globalStoryStore ??= createStoryStore(createStorySaveStorage());
  return globalStoryStore;
}

export function useStory<T>(selector: (s: StoryState) => T): T {
  return useStore(getStoryStore(), selector);
}
