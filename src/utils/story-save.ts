/**
 * Story Mode save file: kept in localStorage under `as.story.save`, and exported or loaded as JSON.
 *
 * A loaded file is never trusted: it is checked for size, schema and types, every diagram goes
 * through the same parser as a Free Mode import, and grades are recomputed from scores. A bad file
 * is rejected with a reason code (the UI turns it into text in the active language) and the
 * current progress is left as it is. Ranks and unlocks are not stored (see engine/story/progress).
 */
import type { Architecture } from '../types';
import type { Locale } from '../types/story';
import { gradeFor } from '../engine/story/scoring';
import { FINAL_LEVEL, levelNumber, type BestResult, type BestResults } from '../engine/story/progress';
import { parseArchitectureJSON } from './exporters';
import type { KeyValueStore } from './persistence';

export const STORY_SAVE_KEY = 'as.story.save';
export const STORY_SCHEMA_VERSION = 1;
/** Far above a full 35-level save; anything bigger is not ours. */
export const MAX_SAVE_BYTES = 2_000_000;
export const PLAYER_NAME_MAX = 24;
export const DEFAULT_PLAYER_NAME = 'Ada';

export interface LevelSave {
  /** Best passing result. */
  best?: BestResult;
  /** The diagram as the player last left it in this level, to resume from. */
  diagram?: Architecture;
}

export interface StorySave {
  schemaVersion: typeof STORY_SCHEMA_VERSION;
  playerName: string;
  /** The level the player was last on. */
  currentLevel: string;
  levels: Partial<Record<string, LevelSave>>;
  /** The language the save was made in, so loading can offer to switch. */
  settings: { locale: Locale };
  savedAt: string;
}

export type SaveError = 'too-large' | 'not-json' | 'not-a-save' | 'newer-version' | 'invalid';
export type ParseSaveResult = { ok: true; save: StorySave; fromVersion: number } | { ok: false; error: SaveError; detail?: string };

export function newSave(locale: Locale = 'en', now = new Date()): StorySave {
  return { schemaVersion: STORY_SCHEMA_VERSION, playerName: DEFAULT_PLAYER_NAME, currentLevel: 'L01', levels: {}, settings: { locale }, savedAt: now.toISOString() };
}

/** The best results in the shape the progress functions take. */
export function bestResults(save: StorySave): BestResults {
  const out: BestResults = {};
  for (const [id, l] of Object.entries(save.levels)) if (l?.best) out[id] = l.best;
  return out;
}

/** Does the save hold anything a load would throw away? */
export function hasProgress(save: StorySave): boolean {
  return Object.values(save.levels).some((l) => l?.best || l?.diagram);
}

export function serializeSave(save: StorySave): string {
  return JSON.stringify(save, null, 2);
}

/** Trims, drops control characters and caps the length. An empty name falls back to the default. */
export function cleanPlayerName(raw: string): string {
  const name = Array.from(raw.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim()).slice(0, PLAYER_NAME_MAX).join('');
  return name || DEFAULT_PLAYER_NAME;
}

const isLevelId = (v: unknown): v is string => typeof v === 'string' && /^L\d{2}$/.test(v) && levelNumber(v) >= 1 && levelNumber(v) <= FINAL_LEVEL;
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Brings an older save up to the current schema. Schema 1 is the first, so this only rejects
 * saves from a newer version of the site; later schemas add their steps here.
 */
export function migrateSave(raw: Record<string, unknown>): { doc: Record<string, unknown>; fromVersion: number } | null {
  const version = raw.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) return null;
  if (version > STORY_SCHEMA_VERSION) return null;
  return { doc: raw, fromVersion: version };
}

export function parseSave(text: string): ParseSaveResult {
  if (new TextEncoder().encode(text).length > MAX_SAVE_BYTES) return { ok: false, error: 'too-large' };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'not-json' };
  }
  if (!isObject(data) || !('schemaVersion' in data) || !('levels' in data)) return { ok: false, error: 'not-a-save' };
  if (typeof data.schemaVersion === 'number' && data.schemaVersion > STORY_SCHEMA_VERSION) return { ok: false, error: 'newer-version' };
  const migrated = migrateSave(data);
  if (!migrated) return { ok: false, error: 'not-a-save' };
  const doc = migrated.doc;
  const invalid = (detail: string): ParseSaveResult => ({ ok: false, error: 'invalid', detail });

  if (typeof doc.playerName !== 'string') return invalid('playerName');
  if (!isLevelId(doc.currentLevel)) return invalid('currentLevel');
  if (!isObject(doc.settings) || (doc.settings.locale !== 'en' && doc.settings.locale !== 'es')) return invalid('settings.locale');
  if (typeof doc.savedAt !== 'string' || Number.isNaN(Date.parse(doc.savedAt))) return invalid('savedAt');
  if (!isObject(doc.levels)) return invalid('levels');

  const levels: StorySave['levels'] = {};
  for (const [id, raw] of Object.entries(doc.levels)) {
    if (!isLevelId(id) || !isObject(raw)) return invalid(`levels.${id}`);
    const level: LevelSave = {};
    if (raw.best !== undefined) {
      const best = raw.best;
      if (!isObject(best) || typeof best.score !== 'number' || !Number.isFinite(best.score) || best.score < 0 || best.score > 100) return invalid(`levels.${id}.best`);
      // The grade always follows the score, whatever the file says.
      level.best = { score: best.score, grade: gradeFor(best.score) };
    }
    if (raw.diagram !== undefined) {
      const parsed = parseArchitectureJSON(JSON.stringify(raw.diagram));
      if (!parsed.ok) return invalid(`levels.${id}.diagram`);
      level.diagram = parsed.architecture;
    }
    levels[id] = level;
  }

  return {
    ok: true,
    fromVersion: migrated.fromVersion,
    save: {
      schemaVersion: STORY_SCHEMA_VERSION,
      playerName: cleanPlayerName(doc.playerName),
      currentLevel: doc.currentLevel,
      levels,
      settings: { locale: doc.settings.locale },
      savedAt: new Date(doc.savedAt).toISOString(),
    },
  };
}

export interface ImportPlan {
  save: StorySave;
  /** Loading replaces progress that exists: ask first. */
  overwrites: boolean;
  /** The file was made in another language: offer to switch, never switch on its own. */
  otherLocale: Locale | null;
}

/** Checks a file chosen for loading against the current save. Changes nothing. */
export function planImport(text: string, current: StorySave, activeLocale: Locale): { ok: true; plan: ImportPlan } | { ok: false; error: SaveError; detail?: string } {
  const parsed = parseSave(text);
  if (!parsed.ok) return parsed;
  const fileLocale = parsed.save.settings.locale;
  return { ok: true, plan: { save: parsed.save, overwrites: hasProgress(current), otherLocale: fileLocale !== activeLocale ? fileLocale : null } };
}

function browserStore(): KeyValueStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * localStorage access for the save. A missing or corrupt stored save reads as none. It stays in
 * storage until the next save, which happens only when the player changes something.
 */
export function createStorySaveStorage(store: KeyValueStore | null = browserStore()) {
  return {
    load(): StorySave | null {
      let raw: string | null = null;
      try {
        raw = store?.getItem(STORY_SAVE_KEY) ?? null;
      } catch {
        return null;
      }
      if (!raw) return null;
      const parsed = parseSave(raw);
      return parsed.ok ? parsed.save : null;
    },
    save(save: StorySave): boolean {
      try {
        store?.setItem(STORY_SAVE_KEY, JSON.stringify(save));
        return !!store;
      } catch {
        return false; // quota exceeded or storage disabled
      }
    },
  };
}

export type StorySaveStorage = ReturnType<typeof createStorySaveStorage>;
