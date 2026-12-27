import type { Lesson } from '../../types/lesson';
import { firstPipelineLesson } from './first-pipeline';
import { localize } from '../../i18n/site';

/** Lesson library. Adding one is data only: steps carry their own checks and feedback. */
export const LESSONS: Lesson[] = localize([firstPipelineLesson]);

export function getLesson(id: string | null | undefined): Lesson | undefined {
  if (!id) return undefined;
  return LESSONS.find((l) => l.id === id);
}
