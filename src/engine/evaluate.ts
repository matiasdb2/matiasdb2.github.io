import type { Architecture, CostReport, Scorecard, ValidationReport } from '../types';
import { ArchitectureGraph } from './dependency-engine';
import { calculateCost } from './cost-calculator';
import { validateArchitecture } from './architecture-validator';
import { scoreArchitecture } from './scoring-engine';

export interface Evaluation {
  graph: ArchitectureGraph;
  cost: CostReport;
  validation: ValidationReport;
  score: Scorecard;
}

/** Single entry point: architecture in, cost + validation + score out. Pure. */
export function evaluateArchitecture(arch: Architecture): Evaluation {
  const graph = new ArchitectureGraph(arch);
  const cost = calculateCost(arch, graph);
  const validation = validateArchitecture(arch, cost, { graph });
  const score = scoreArchitecture(validation, cost, graph.nodes.length);
  return { graph, cost, validation, score };
}
