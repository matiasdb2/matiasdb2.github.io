import type { Lesson } from '../../types/lesson';
import { firstPipelineLesson } from './first-pipeline';

/** Lesson library. Adding one is data only: steps carry their own checks and feedback. */
export const LESSONS: Lesson[] = [firstPipelineLesson];

export function getLesson(id: string | null | undefined): Lesson | undefined {
  if (!id) return undefined;
  return LESSONS.find((l) => l.id === id);
}
