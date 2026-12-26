/** Story Mode levels, in play order. Release 1 ships Chapter 1 (L01–L05). */
import type { Level } from '../../types/story';
import { CHAPTER_1 } from './chapter1';

export const LEVELS: Level[] = [...CHAPTER_1];

export function getLevel(id: string): Level | undefined {
  return LEVELS.find((l) => l.id === id);
}

/** The palette of a level: the component types it unlocks, plus every earlier level's. */
export function availableTypes(id: string): string[] {
  const index = LEVELS.findIndex((l) => l.id === id);
  if (index < 0) return [];
  return [...new Set(LEVELS.slice(0, index + 1).flatMap((l) => l.unlocked))];
}

/** The level after this one, if it exists yet. */
export function nextLevel(id: string): Level | undefined {
  const index = LEVELS.findIndex((l) => l.id === id);
  return index < 0 ? undefined : LEVELS[index + 1];
}
