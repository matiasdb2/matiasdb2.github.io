import { create } from 'zustand';

/**
 * Where the learner is in a lesson. UI state only: it is deliberately kept out of the
 * architecture document, so saving, exporting or importing a design never carries it.
 */
interface LessonState {
  lessonId: string | null;
  stepIndex: number;
  hintShown: boolean;
  start: (lessonId: string) => void;
  go: (index: number) => void;
  toggleHint: () => void;
  exit: () => void;
}

export const useLessonStore = create<LessonState>((set) => ({
  lessonId: null,
  stepIndex: 0,
  hintShown: false,
  start: (lessonId) => set({ lessonId, stepIndex: 0, hintShown: false }),
  go: (index) => set({ stepIndex: Math.max(0, index), hintShown: false }),
  toggleHint: () => set((s) => ({ hintShown: !s.hintShown })),
  exit: () => set({ lessonId: null, stepIndex: 0, hintShown: false }),
}));
