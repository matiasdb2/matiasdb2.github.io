import type { Architecture } from './architecture';

/**
 * A guided lesson is data: steps, the check that decides whether a step is done, and the
 * feedback for both outcomes. The engine reads the real architecture, so a step is never
 * marked done because the learner pressed Next.
 */
export type LessonCheck =
  /** Explanatory step: nothing to validate, the learner continues explicitly. */
  | { kind: 'manual' }
  /** The selected component is one of these types. */
  | { kind: 'selected'; types: string[] }
  /** At least one component of these types is on the canvas. */
  | { kind: 'node'; types: string[] }
  /** A directed connection exists from one of `from` to one of `to`. */
  | { kind: 'edge'; from: string[]; to: string[] }
  /** A directed path exists from one of `from` to one of `to`, through any components. */
  | { kind: 'path'; from: string[]; to: string[] };

export interface LessonStep {
  id: string;
  title: string;
  /** What this step is for, in one sentence. */
  objective: string;
  /** The one action the learner takes. */
  action: string;
  /** Why it matters. */
  reason: string;
  /** Offered on request, never shown by default. */
  hint: string;
  check: LessonCheck;
  /** Feedback when the check passes. */
  done: string;
  /** Feedback while the check fails: what is missing and what to do. */
  todo: string;
}

export interface Lesson {
  id: string;
  title: string;
  /** The business need the learner works from. */
  problem: string;
  /** What they will be able to explain afterwards. */
  outcome: string;
  /** The architecture the lesson opens with (an isolated example, never the learner's work). */
  start: () => Architecture;
  steps: LessonStep[];
  summary: { stores: string; moves: string; processes: string; serves: string };
  /** The question that opens free exploration after the lesson. */
  nextQuestion: string;
}
