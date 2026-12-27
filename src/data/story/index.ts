/** Story Mode levels, in play order. All seven chapters (L01–L35). */
import type { Level } from '../../types/story';
import { CHAPTER_1 } from './chapter1';
import { CHAPTER_2 } from './chapter2';
import { CHAPTER_3 } from './chapter3';
import { CHAPTER_4 } from './chapter4';
import { CHAPTER_5 } from './chapter5';
import { CHAPTER_6 } from './chapter6';
import { CHAPTER_7 } from './chapter7';

export const LEVELS: Level[] = [...CHAPTER_1, ...CHAPTER_2, ...CHAPTER_3, ...CHAPTER_4, ...CHAPTER_5, ...CHAPTER_6, ...CHAPTER_7];

export function getLevel(id: string): Level | undefined {
  return LEVELS.find((l) => l.id === id);
}

/** The levels up to and including this one; none for an unknown id. */
const upTo = (id: string) => LEVELS.slice(0, LEVELS.findIndex((l) => l.id === id) + 1);

/** The palette of a level: the component types it unlocks, plus every earlier level's. */
export function availableTypes(id: string): string[] {
  return [...new Set(upTo(id).flatMap((l) => l.unlocked))];
}

/** The story-only settings the Inspector shows in a level: its own, plus every earlier level's. */
export function availableSettings(id: string): string[] {
  return [...new Set(upTo(id).flatMap((l) => l.shownSettings ?? []))];
}

/** The level after this one, if it exists yet. */
export function nextLevel(id: string): Level | undefined {
  const index = LEVELS.findIndex((l) => l.id === id);
  return index < 0 ? undefined : LEVELS[index + 1];
}
