/**
 * Export / import formats. All functions are pure (string in, string out) except the
 * browser download helpers at the bottom.
 */
import type { Architecture, ArchitectureEdge, ArchitectureNode } from '../types';
import { getComponent, CATEGORY_LABELS, CATEGORY_ORDER } from '../data/components';
import { getScenario, DEFAULT_FREE_PROFILE } from '../data/scenarios';
import { PRICING_DISCLAIMER } from '../data/pricing/illustrative-prices';
import { DEFAULT_ASSUMPTIONS, nodeLabel, parseAnnotations } from '../engine/architecture';
import { resolveProps } from '../engine/conditions';
import { normalizeEnvironmentName, normalizeEnvironments } from '../engine/environments';
import type { Evaluation } from '../engine/evaluate';
import { formatUSD } from '../engine/requirements';

export const EXPORT_FORMAT = 'architecture-studio';

/** JSON export: the full document plus scenario context so it can be reconstructed anywhere. */
export function toJSON(arch: Architecture, evaluation?: Evaluation): string {
  const scenario = getScenario(arch.scenarioId);
  return JSON.stringify(
    {
      format: EXPORT_FORMAT,
      exportedAt: new Date().toISOString(),
      scenario: scenario ? { id: scenario.id, title: scenario.title, budgetUSD: scenario.budget.monthlyUSD } : null,
      architecture: arch,
      summary: evaluation
        ? { score: evaluation.score.overall, grade: evaluation.score.grade, monthlyCostUSD: Math.round(evaluation.cost.total), findings: evaluation.validation.counts }
        : undefined,
    },
    null,
    2,
  );
}

export type ParseResult = { ok: true; architecture: Architecture; warnings: string[] } | { ok: false; error: string };

/** Parses either an export envelope or a bare Architecture, validating and normalising it. */
export function parseArchitectureJSON(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'The file is not valid JSON.' };
  }
  const obj = data as Record<string, unknown>;
  const raw = (obj && typeof obj === 'object' && 'architecture' in obj ? obj.architecture : obj) as Partial<Architecture> | null;
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.nodes) || !Array.isArray(raw.edges)) {
    return { ok: false, error: 'This does not look like an Architecture Studio export (missing nodes/edges).' };
  }
  const warnings: string[] = [];
  const nodes: ArchitectureNode[] = [];
  for (const n of raw.nodes as ArchitectureNode[]) {
    if (!n || typeof n.id !== 'string' || typeof n.type !== 'string') continue;
    const def = getComponent(n.type);
    if (!def) {
      warnings.push(`Unknown component type "${n.type}" was skipped.`);
      continue;
    }
    const x = Number(n.position?.x);
    const y = Number(n.position?.y);
    nodes.push({
      id: n.id,
      type: n.type,
      label: typeof n.label === 'string' ? n.label : undefined,
      position: { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0 },
      props: resolveProps(def, n.props),
    });
  }
  const ids = new Set(nodes.map((n) => n.id));
  const edges: ArchitectureEdge[] = (raw.edges as ArchitectureEdge[]).filter(
    (e) => e && typeof e.id === 'string' && ids.has(e.source) && ids.has(e.target) && e.source !== e.target,
  );
  if (edges.length < raw.edges.length) warnings.push(`${raw.edges.length - edges.length} connection(s) referenced missing components and were skipped.`);
  const rawEnvs: unknown[] = Array.isArray(raw.settings?.environments) ? raw.settings!.environments : ['prod'];
  const envs = normalizeEnvironments(rawEnvs);
  const invalidEnvs = rawEnvs.filter((e) => normalizeEnvironmentName(e) === null);
  if (invalidEnvs.length) warnings.push(`Skipped environment name(s) that are not valid identifiers: ${invalidEnvs.map((e) => JSON.stringify(e)).join(', ')}.`);
  const scenarioId = typeof raw.scenarioId === 'string' && getScenario(raw.scenarioId) ? raw.scenarioId : null;
  const now = new Date().toISOString();
  return {
    ok: true,
    warnings,
    architecture: {
      schemaVersion: 1,
      id: typeof raw.id === 'string' ? raw.id : `arch-import-${Date.now().toString(36)}`,
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'Imported architecture',
      mode: scenarioId ? (raw.mode === 'free' ? 'free' : 'guided') : 'free',
      scenarioId,
      nodes,
      edges,
      annotations: parseAnnotations((raw as { annotations?: unknown }).annotations),
      settings: { environments: envs.length ? envs : ['prod'] },
      assumptions: {
        ...DEFAULT_ASSUMPTIONS,
        ...(raw.assumptions ?? {}),
        priceOverrides: { ...(raw.assumptions?.priceOverrides ?? {}) },
      },
      profile: { ...DEFAULT_FREE_PROFILE, ...(raw.profile ?? {}) },
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
      updatedAt: now,
    },
  };
}

const EDGE_ARROWS: Record<string, string> = { data: '-->', control: '-.->', deploy: '-.->', source: '-.->' };

/** Mermaid flowchart grouped by category. Positions are not representable and are dropped. */
export function toMermaid(arch: Architecture, evaluation: Evaluation): string {
  const id = (s: string) => s.replace(/[^A-Za-z0-9_]/g, '_');
  const esc = (s: string) => s.replace(/"/g, "'");
  const lines = ['flowchart LR'];
  for (const cat of CATEGORY_ORDER) {
    const members = evaluation.graph.nodes.filter((n) => n.def.category === cat);
    if (!members.length) continue;
    lines.push(`  subgraph ${cat}["${CATEGORY_LABELS[cat]}"]`);
    for (const n of members) lines.push(`    ${id(n.node.id)}["${esc(n.label)}"]`);
    lines.push('  end');
  }
  for (const e of evaluation.graph.edges) {
    const [from, to] = e.reversed ? [e.target, e.source] : [e.source, e.target];
    const arrow = EDGE_ARROWS[e.kind] ?? '-.->';
    lines.push(`  ${id(from.node.id)} ${arrow}|${esc(e.label)}| ${id(to.node.id)}`);
  }
  lines.push('  classDef azure fill:#0f2740,stroke:#4aa3ff,color:#e6e9ef');
  lines.push('  classDef databricks fill:#3a1712,stroke:#ff5f46,color:#e6e9ef');
  lines.push('  classDef source fill:#22252b,stroke:#9aa3ae,color:#e6e9ef');
  const src = evaluation.graph.nodes.filter((n) => n.def.vendor === 'external').map((n) => id(n.node.id));
  const az = evaluation.graph.nodes.filter((n) => n.def.vendor !== 'databricks' && n.def.vendor !== 'external').map((n) => id(n.node.id));
  const db = evaluation.graph.nodes.filter((n) => n.def.vendor === 'databricks').map((n) => id(n.node.id));
  if (az.length) lines.push(`  class ${az.join(',')} azure`);
  if (db.length) lines.push(`  class ${db.join(',')} databricks`);
  if (src.length) lines.push(`  class ${src.join(',')} source`);
  void arch;
  return lines.join('\n');
}

/** Bill of materials as CSV. */
export function toBillOfMaterials(arch: Architecture, evaluation: Evaluation): string {
  const csv = (v: string | number) => (typeof v === 'number' ? v.toFixed(2) : `"${v.replace(/"/g, '""')}"`);
  const rows = [['Component', 'Service', 'Vendor', 'Category', 'Key configuration', 'Production USD/month', 'Non-production USD/month', 'Total USD/month'].map(csv).join(',')];
  for (const c of evaluation.cost.components) {
    const gn = evaluation.graph.get(c.nodeId)!;
    const config = gn.def.properties
      .slice(0, 4)
      .map((p) => `${p.label}: ${String(gn.props[p.key])}`)
      .join('; ');
    rows.push([c.name, gn.def.name, gn.def.vendor, CATEGORY_LABELS[gn.def.category], config, c.production, c.nonProduction, c.total].map(csv).join(','));
  }
  rows.push([csv('TOTAL'), '', '', '', csv(`Environments: ${arch.settings.environments.join('/')}`), csv(evaluation.cost.production), csv(evaluation.cost.nonProduction), csv(evaluation.cost.total)].join(','));
  return rows.join('\n');
}

/** Markdown architecture summary. */
export function toSummary(arch: Architecture, evaluation: Evaluation): string {
  const scenario = getScenario(arch.scenarioId);
  const { cost, validation, score, graph } = evaluation;
  const out: string[] = [`# ${arch.name}`, ''];
  out.push(scenario ? `**Scenario:** ${scenario.title} (${scenario.industry})` : '**Mode:** Free architecture');
  out.push(`**Environments:** ${arch.settings.environments.join(', ')}`);
  out.push(`**Score:** ${score.overall}/100 — ${score.grade}`);
  out.push(`**Estimated monthly cost:** ${formatUSD(cost.total)}${cost.budget !== null ? ` (${Math.round((cost.utilization ?? 0) * 100)}% of ${formatUSD(cost.budget)} budget)` : ''}`, '');
  out.push('## Components', '');
  for (const cat of CATEGORY_ORDER) {
    const members = graph.nodes.filter((n) => n.def.category === cat);
    if (!members.length) continue;
    out.push(`### ${CATEGORY_LABELS[cat]}`);
    for (const n of members) out.push(`- **${n.label}** (${n.def.name}) — ${n.def.tagline}`);
    out.push('');
  }
  out.push('## Data and control flows', '');
  for (const e of graph.edges) out.push(`- ${e.source.label} → ${e.target.label} (${e.label})`);
  if (validation.requirements.length) {
    out.push('', '## Requirements', '');
    for (const r of validation.requirements) out.push(`- [${r.met ? 'x' : ' '}] ${r.title} *(${r.priority})* — ${r.detail}`);
  }
  out.push('', '## Open findings', '');
  const open = validation.findings.filter((f) => f.severity !== 'passed');
  if (!open.length) out.push('- None.');
  for (const f of open) out.push(`- **${f.severity.toUpperCase()}** ${f.title}${f.fix ? ` — ${f.fix}` : ''}`);
  out.push('', '## Strengths', '', ...(score.strengths.length ? score.strengths.map((s) => `- ${s}`) : ['- —']));
  out.push('', `> ${PRICING_DISCLAIMER}`);
  return out.join('\n');
}

/** Plain text listing of node labels — handy for tests and assistants. */
export function describeNodes(arch: Architecture): string[] {
  return arch.nodes.map((n) => nodeLabel(n));
}

// ── Browser helpers ──────────────────────────────────────────────────────────

export function downloadText(filename: string, text: string, mime = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadDataUrl(filename: string, dataUrl: string) {
  const a = Object.assign(document.createElement('a'), { href: dataUrl, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'architecture';
}
