import type { Architecture } from '../types';
import type { Lesson, LessonCheck } from '../types/lesson';

export interface StepProgress {
  id: string;
  done: boolean;
  /** Why the step is done, or what is still missing. */
  detail: string;
}

export interface LessonProgress {
  steps: StepProgress[];
  doneCount: number;
  /** Every step that can be validated has passed. */
  complete: boolean;
  /** First step still to do; explanatory steps never block it. `steps.length` when complete. */
  nextIndex: number;
}

const typeOf = (arch: Architecture, id: string) => arch.nodes.find((n) => n.id === id)?.type;

/** Directed reachability over the design's connections, from any of `from` to any of `to`. */
function hasPath(arch: Architecture, from: string[], to: string[]): boolean {
  const starts = arch.nodes.filter((n) => from.includes(n.type)).map((n) => n.id);
  const targets = new Set(arch.nodes.filter((n) => to.includes(n.type)).map((n) => n.id));
  if (!starts.length || !targets.size) return false;
  const seen = new Set(starts);
  const queue = [...starts];
  while (queue.length) {
    const id = queue.shift()!;
    for (const e of arch.edges) {
      if (e.source !== id || seen.has(e.target)) continue;
      if (targets.has(e.target)) return true;
      seen.add(e.target);
      queue.push(e.target);
    }
  }
  return false;
}

/** Whether one lesson check holds for the design. Also used by Story Mode goals. */
export function checkDone(check: LessonCheck, arch: Architecture, selectedNodeId: string | null): boolean {
  switch (check.kind) {
    case 'manual':
      return false;
    case 'selected': {
      const type = selectedNodeId ? typeOf(arch, selectedNodeId) : undefined;
      return !!type && check.types.includes(type);
    }
    case 'node':
      return arch.nodes.some((n) => check.types.includes(n.type));
    case 'edge':
      return arch.edges.some((e) => {
        const s = typeOf(arch, e.source);
        const t = typeOf(arch, e.target);
        return !!s && !!t && check.from.includes(s) && check.to.includes(t);
      });
    case 'path':
      return hasPath(arch, check.from, check.to);
  }
}

/** Evaluates every step against the current design. Pure: same input, same result. */
export function evaluateLesson(lesson: Lesson, arch: Architecture, selectedNodeId: string | null): LessonProgress {
  const steps = lesson.steps.map((step) => {
    const done = checkDone(step.check, arch, selectedNodeId);
    return { id: step.id, done, detail: done ? step.done : step.todo };
  });
  const nextIndex = lesson.steps.findIndex((step, i) => step.check.kind !== 'manual' && !steps[i].done);
  return {
    steps,
    doneCount: steps.filter((s) => s.done).length,
    complete: nextIndex === -1,
    nextIndex: nextIndex === -1 ? lesson.steps.length : nextIndex,
  };
}
