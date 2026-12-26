/**
 * Story Mode goal checks. Pure: a design and its Free Mode evaluation in, true or false out.
 * Requirement and lesson checks reuse the Free Mode evaluators, so a goal accepts every design
 * that provides what it asks for, not one exact graph.
 */
import type { Architecture } from '../../types';
import type { FindingLevel, NodeMatch, StoryCheck } from '../../types/story';
import { evaluateCondition } from '../conditions';
import type { GraphNode } from '../dependency-engine';
import type { Evaluation } from '../evaluate';
import { checkDone } from '../lesson';
import { evaluateCheck } from '../requirements';

export interface CheckContext {
  arch: Architecture;
  evaluation: Evaluation;
  /** The level's budget, for `budget` requirement checks. */
  budgetUSD?: number;
}

const LEVEL_RANK: Record<FindingLevel, number> = { recommendation: 0, warning: 1, error: 2 };
const SEVERITY_RANK: Partial<Record<string, number>> = LEVEL_RANK;

const matches = (n: GraphNode, m: NodeMatch) => m.types.includes(n.def.type) && (!m.where || evaluateCondition(m.where, n.props));

export function evaluateStoryCheck(check: StoryCheck, ctx: CheckContext): boolean {
  const { arch, evaluation } = ctx;
  const { graph } = evaluation;
  switch (check.kind) {
    case 'requirement':
      // The level, not a scenario, holds the budget.
      if (check.check.type === 'budget') return ctx.budgetUSD !== undefined && evaluation.cost.total <= ctx.budgetUSD;
      return evaluateCheck(check.check, { graph, arch, cost: evaluation.cost }).met;
    case 'lesson':
      // Selection is UI state, so a `selected` check never counts towards a level.
      return check.check.kind === 'selected' ? false : checkDone(check.check, arch, null);
    case 'each-reaches': {
      const starts = graph.nodes.filter((n) => check.from.includes(n.def.type));
      if (!starts.length) return false;
      return starts.every((s) => graph.findDataPath((n) => n.node.id === s.node.id, check.to) !== null);
    }
    case 'count': {
      const n = arch.nodes.filter((x) => check.types.includes(x.type)).length;
      return (check.min === undefined || n >= check.min) && (check.max === undefined || n <= check.max);
    }
    case 'setting': {
      const nodes = graph.nodes.filter((n) => check.types.includes(n.def.type));
      if (!nodes.length) return false;
      const holds = (props: (typeof nodes)[number]['props']) => evaluateCondition(check.condition, props);
      return check.every ? nodes.every((n) => holds(n.props)) : nodes.some((n) => holds(n.props));
    }
    case 'flow': {
      // The nodes that can stand at each step, given a chain of direct data connections up to it.
      const [first, ...rest] = check.steps;
      let at = graph.nodes.filter((n) => matches(n, first));
      for (const step of rest) at = [...new Set(at.flatMap((n) => graph.dataSuccessors(n.node.id)))].filter((n) => matches(n, step));
      return at.length > 0;
    }
    case 'each-linked': {
      const nodes = graph.nodes.filter((n) => check.types.includes(n.def.type));
      return nodes.length > 0 && nodes.every((n) => graph.edges.some(
        (e) => (e.target === n && !!check.from?.includes(e.source.def.type)) || (e.source === n && !!check.to?.includes(e.target.def.type)),
      ));
    }
    case 'no-finding':
      return !evaluation.validation.findings.some(
        (f) =>
          f.ruleId === check.ruleId &&
          (check.idPrefix === undefined || f.id.startsWith(`${check.ruleId}:${check.idPrefix}`)) &&
          (SEVERITY_RANK[f.severity] ?? -1) >= LEVEL_RANK[check.atLeast],
      );
    case 'absent':
      return !arch.nodes.some((n) => check.types.includes(n.type));
    case 'not':
      return !evaluateStoryCheck(check.check, ctx);
    case 'all':
      return check.checks.every((c) => evaluateStoryCheck(c, ctx));
    case 'any':
      return check.checks.some((c) => evaluateStoryCheck(c, ctx));
  }
}
