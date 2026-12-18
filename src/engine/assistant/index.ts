/**
 * FUTURE: AI Architect assistant — interface boundary only.
 *
 * No AI model is called in this release. This module defines the contract a future
 * assistant service must implement and the context it would receive, so it can be added
 * (e.g. behind a small backend proxy calling Azure OpenAI) without touching the engine.
 * The UI checks `assistant.available` and shows the feature as "planned" while it is false.
 */
import type { Architecture } from '../../types';
import type { Evaluation } from '../evaluate';
import { getScenario } from '../../data/scenarios';

export interface AssistantContext {
  architecture: Architecture;
  scenario: { id: string; title: string; requirements: { id: string; title: string; priority: string; met: boolean }[] } | null;
  findings: { severity: string; title: string; what: string; fix?: string }[];
  cost: { totalUSD: number; budgetUSD: number | null; topDrivers: { name: string; totalUSD: number }[] };
  score: { overall: number; grade: string };
}

export interface ArchitectureAssistant {
  readonly available: boolean;
  reviewArchitecture(ctx: AssistantContext): Promise<string>;
  explainFinding(ctx: AssistantContext, findingId: string): Promise<string>;
  suggestComponents(ctx: AssistantContext): Promise<{ type: string; reason: string }[]>;
  compareArchitectures(a: AssistantContext, b: AssistantContext): Promise<string>;
  summarize(ctx: AssistantContext): Promise<string>;
}

/** Builds the compact, model-ready context from an evaluation. Pure and usable today. */
export function buildAssistantContext(arch: Architecture, ev: Evaluation): AssistantContext {
  const scenario = getScenario(arch.scenarioId);
  return {
    architecture: arch,
    scenario: scenario
      ? { id: scenario.id, title: scenario.title, requirements: ev.validation.requirements.map((r) => ({ id: r.id, title: r.title, priority: r.priority, met: r.met })) }
      : null,
    findings: ev.validation.findings.filter((f) => f.severity !== 'passed').map((f) => ({ severity: f.severity, title: f.title, what: f.what, fix: f.fix })),
    cost: { totalUSD: Math.round(ev.cost.total), budgetUSD: ev.cost.budget, topDrivers: ev.cost.topDrivers.map((d) => ({ name: d.name, totalUSD: Math.round(d.total) })) },
    score: { overall: ev.score.overall, grade: ev.score.grade },
  };
}

const unavailable = () => Promise.reject(new Error('The AI Architect assistant is a planned feature and is not available in this release.'));

/** The only implementation shipped: explicitly unavailable. */
export const assistant: ArchitectureAssistant = {
  available: false,
  reviewArchitecture: unavailable,
  explainFinding: unavailable,
  suggestComponents: unavailable,
  compareArchitectures: unavailable,
  summarize: unavailable,
};
