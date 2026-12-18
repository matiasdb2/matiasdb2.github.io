/**
 * Local persistence (localStorage by default; any Storage-like object can be injected,
 * which keeps this module testable without a browser).
 */
import type { Architecture } from '../types';
import { parseArchitectureJSON } from './exporters';

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const DRAFT_KEY = 'as.draft.v1';
export const SAVES_KEY = 'as.saves.v1';

export interface SavedEntry {
  id: string;
  name: string;
  scenarioId: string | null;
  savedAt: string;
  architecture: Architecture;
}

function browserStore(): KeyValueStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function createPersistence(store: KeyValueStore | null = browserStore()) {
  const read = (key: string): string | null => {
    try {
      return store?.getItem(key) ?? null;
    } catch {
      return null;
    }
  };
  const write = (key: string, value: string): boolean => {
    try {
      store?.setItem(key, value);
      return !!store;
    } catch {
      return false; // quota exceeded or storage disabled
    }
  };

  function listSaves(): SavedEntry[] {
    const raw = read(SAVES_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as SavedEntry[];
      return Array.isArray(parsed) ? parsed.filter((e) => e && e.architecture && e.id) : [];
    } catch {
      return [];
    }
  }

  return {
    loadDraft(): Architecture | null {
      const raw = read(DRAFT_KEY);
      if (!raw) return null;
      const result = parseArchitectureJSON(raw);
      return result.ok ? result.architecture : null;
    },
    saveDraft(arch: Architecture): boolean {
      return write(DRAFT_KEY, JSON.stringify(arch));
    },
    listSaves,
    save(arch: Architecture, now = new Date()): SavedEntry | null {
      const entry: SavedEntry = { id: arch.id, name: arch.name, scenarioId: arch.scenarioId, savedAt: now.toISOString(), architecture: arch };
      const saves = [entry, ...listSaves().filter((s) => s.id !== arch.id)].slice(0, 50);
      return write(SAVES_KEY, JSON.stringify(saves)) ? entry : null;
    },
    load(id: string): Architecture | null {
      const entry = listSaves().find((s) => s.id === id);
      if (!entry) return null;
      const result = parseArchitectureJSON(JSON.stringify(entry.architecture));
      return result.ok ? result.architecture : null;
    },
    remove(id: string): void {
      write(SAVES_KEY, JSON.stringify(listSaves().filter((s) => s.id !== id)));
    },
  };
}

export type Persistence = ReturnType<typeof createPersistence>;
