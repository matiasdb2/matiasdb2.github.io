/**
 * Story Mode progress. Ranks and unlocks are worked out from the best result per level and never
 * stored, so a save cannot hold a rank its results don't earn. Pure.
 */
import type { Grade, LevelResult } from '../../types/story';

/** The best passing result of one level, as kept in the save. */
export interface BestResult {
  score: number;
  grade: Grade;
}

export type BestResults = Partial<Record<string, BestResult>>;

export type Rank = 'novice' | 'rookie' | 'trainee' | 'apprentice' | 'engineer' | 'senior' | 'architect' | 'principal';

/** One rank per chapter, five levels each; clearing the last level gives `principal`. */
const CHAPTER_RANKS: Rank[] = ['novice', 'rookie', 'trainee', 'apprentice', 'engineer', 'senior', 'architect'];
export const FINAL_LEVEL = 35;

/** 'L07' → 7. */
export const levelNumber = (id: string) => Number(id.slice(1));
export const levelId = (n: number) => `L${String(n).padStart(2, '0')}`;

/** Keeps the better of the stored best and a new result. Failed results never count. */
export function mergeBest(best: BestResults, result: LevelResult): BestResults {
  if (result.status !== 'passed' || !result.grade) return best;
  const prev = best[result.levelId];
  if (prev && prev.score >= result.score) return best;
  return { ...best, [result.levelId]: { score: result.score, grade: result.grade } };
}

/** How many levels are cleared in a row from L01. Levels unlock in order, so a gap stops the count. */
export function clearedCount(best: BestResults): number {
  let n = 0;
  while (best[levelId(n + 1)]) n++;
  return n;
}

/** L01 is always open; each later level opens once the one before it is cleared (D or better). */
export function isUnlocked(id: string, best: BestResults): boolean {
  return levelNumber(id) <= clearedCount(best) + 1;
}

/** The rank of the next level to play (Novice for 1–5, Rookie for 6–10, …); clearing L35 gives Principal. */
export function rankFor(best: BestResults): Rank {
  const cleared = clearedCount(best);
  if (cleared >= FINAL_LEVEL) return 'principal';
  return CHAPTER_RANKS[Math.floor(cleared / 5)];
}
