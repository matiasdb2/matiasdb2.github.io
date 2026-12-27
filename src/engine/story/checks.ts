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

type Graph = Evaluation['graph'];

const linked = (graph: Graph, n: GraphNode, m: NodeMatch) => graph.edges.some((e) => e.target === n && matches(graph, e.source, m));

function matches(graph: Graph, n: GraphNode, m: NodeMatch | NodeMatch[]): boolean {
  if (Array.isArray(m)) return m.some((x) => matches(graph, n, x));
  return m.types.includes(n.def.type)
    && (!m.where || evaluateCondition(m.where, n.props))
    && (!m.linkedFrom || linked(graph, n, m.linkedFrom))
    && (!m.notLinkedFrom || !linked(graph, n, m.notLinkedFrom));
}

/** Every node that data reaches from these ones, never entering a `blocked` node. */
function downstream(graph: Graph, from: GraphNode[], blocked: (n: GraphNode) => boolean = () => false): GraphNode[] {
  const seen = new Set<GraphNode>();
  const queue = [...from];
  for (let n = queue.pop(); n; n = queue.pop()) {
    for (const next of graph.dataSuccessors(n.node.id)) {
      if (seen.has(next) || blocked(next)) continue;
      seen.add(next);
      queue.push(next);
    }
  }
  return [...seen];
}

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
      const { to } = check;
      if (typeof to === 'string') return starts.every((s) => graph.findDataPath((n) => n.node.id === s.node.id, to) !== null);
      const reached = starts.map((s) => downstream(graph, [s]));
      return graph.nodes.some((n) => matches(graph, n, to) && reached.every((r) => r.includes(n)));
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
      let at = graph.nodes.filter((n) => matches(graph, n, first));
      for (const step of rest) {
        const { through } = check;
        const outside = through && ((n: GraphNode) => !matches(graph, n, through) && !matches(graph, n, step));
        const next = check.loose ? downstream(graph, at, outside) : at.flatMap((n) => graph.dataSuccessors(n.node.id));
        at = [...new Set(next)].filter((n) => matches(graph, n, step));
      }
      return at.length > 0;
    }
    case 'no-path': {
      const blocked = (n: GraphNode) => matches(graph, n, check.except);
      const from = graph.nodes.filter((n) => matches(graph, n, check.from) && !blocked(n));
      return !downstream(graph, from, blocked).some((n) => matches(graph, n, check.to));
    }
    case 'each-linked': {
      const nodes = graph.nodes.filter((n) => matches(graph, n, check));
      return nodes.length > 0 && nodes.every((n) => graph.edges.some(
        (e) => (e.target === n && !!check.from?.includes(e.source.def.type)) || (e.source === n && !!check.to?.includes(e.target.def.type)),
      ));
    }
    case 'idempotent':
      return [...graph.ofType('serverless-compute'), ...graph.ofType('databricks-compute')]
        .filter((n) => graph.dataSuccessors(n.node.id).some((s) => s.def.type === 'delta-lake'))
        .every((n) => {
          if (n.props.writeMode !== 'append') return true;
          const inputs = graph.dataPredecessors(n.node.id);
          // A stream keeps its place in Event Hubs and in a raw table, so it reads each row once.
          const stream = ['streaming', 'mixed'].includes(String(n.props.workloadType));
          const once = (i: GraphNode) => i.def.type === 'auto-loader'
            || (stream && (i.def.type === 'event-hubs' || (i.def.type === 'delta-lake' && i.props.layer === 'bronze')));
          return inputs.length > 0 && inputs.every(once);
        });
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
