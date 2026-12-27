/**
 * Export / import formats. All functions are pure (string in, string out) except the
 * browser download helpers at the bottom.
 */
import type { Architecture, ArchitectureEdge, ArchitectureNode } from '../types';
import { getComponent, CATEGORY_LABELS, CATEGORY_ORDER } from '../data/components';
import { getScenario, DEFAULT_FREE_PROFILE } from '../data/scenarios';
import { PRICING_DISCLAIMER } from '../data/pricing/illustrative-prices';
import { DEFAULT_ASSUMPTIONS, nodeLabel, parseAnnotations } from '../engine/architecture';
import { CURRENT_SCHEMA_VERSION, migrateArchitecture } from '../engine/migrations';
import { resolveProps } from '../engine/conditions';
import { normalizeEnvironmentName, normalizeEnvironments } from '../engine/environments';
import type { Evaluation } from '../engine/evaluate';
import { formatUSD } from '../engine/requirements';
import { CATEGORY_GROUP, PALETTE } from '../theme';
import { tr, tx } from '../i18n/site';

// i18n: error | warning | recommendation | unknown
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
      // A snapshot for readers of the file. It is never read back: import recomputes everything.
      summary: evaluation
        ? { note: tr('Snapshot at export time; recalculated on import.'), score: evaluation.score.overall, grade: tr(evaluation.score.grade), monthlyCostUSD: Math.round(evaluation.cost.total), findings: evaluation.validation.counts }
        : undefined,
    },
    null,
    2,
  );
}

/** What an import changed or could not carry over. Shown before the canvas is replaced. */
export interface ImportReport {
  /** Schema version declared by the file (1 when absent). */
  fromVersion: number;
  /** Notes from schema migrations. */
  migrated: string[];
  /** Component types this version does not know; kept on the canvas as placeholders. */
  unsupported: { type: string; count: number }[];
  /** Settings the catalogue does not define, dropped (node label: key). */
  unknownProps: string[];
  /** Settings with a value of the wrong type or outside its options, replaced by the default. */
  invalidValues: string[];
  /** How many settings were missing and took their default value. */
  defaultsApplied: number;
  /** Other problems: skipped connections, invalid environment names. */
  warnings: string[];
}

export type ParseResult = { ok: true; architecture: Architecture; warnings: string[]; report: ImportReport } | { ok: false; error: string };

/** True when the import changes or drops something the user should see before continuing. */
export function importNeedsReview(r: ImportReport): boolean {
  return r.migrated.length > 0 || r.unsupported.length > 0 || r.unknownProps.length > 0 || r.invalidValues.length > 0 || r.warnings.length > 0;
}

/**
 * Parses either an export envelope or a bare Architecture, migrating and normalising it.
 * Derived values in the file (score, cost, findings) are ignored: the engine recomputes them.
 * Unknown component types are kept, with their original settings, as unsupported placeholders.
 */
export function parseArchitectureJSON(text: string): ParseResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: tr('The file is not valid JSON.') };
  }
  const obj = data as Record<string, unknown>;
  const raw0 = (obj && typeof obj === 'object' && 'architecture' in obj ? obj.architecture : obj) as Record<string, unknown> | null;
  if (!raw0 || typeof raw0 !== 'object' || !Array.isArray(raw0.nodes) || !Array.isArray(raw0.edges)) {
    return { ok: false, error: tr('This does not look like an Architecture Studio export (missing nodes/edges).') };
  }
  const { doc, fromVersion, notes } = migrateArchitecture(raw0);
  const raw = doc as Partial<Architecture>;
  const warnings: string[] = [];
  const unknownProps: string[] = [];
  const invalidValues: string[] = [];
  const unsupportedCount = new Map<string, number>();
  let defaultsApplied = 0;
  const nodes: ArchitectureNode[] = [];
  for (const n of raw.nodes as ArchitectureNode[]) {
    if (!n || typeof n.id !== 'string' || typeof n.type !== 'string') {
      warnings.push(tr('A component without an id or type was skipped.'));
      continue;
    }
    const x = Number(n.position?.x);
    const y = Number(n.position?.y);
    const position = { x: Number.isFinite(x) ? x : 0, y: Number.isFinite(y) ? y : 0 };
    const label = typeof n.label === 'string' ? n.label : undefined;
    const stored = n.props && typeof n.props === 'object' ? n.props : {};
    const def = getComponent(n.type);
    if (!def) {
      unsupportedCount.set(n.type, (unsupportedCount.get(n.type) ?? 0) + 1);
      nodes.push({ id: n.id, type: n.type, label, position, props: { ...stored } });
      continue;
    }
    const name = label || def.shortName;
    const props = resolveProps(def, stored);
    for (const key of Object.keys(stored)) if (!def.properties.some((p) => p.key === key)) unknownProps.push(`${name}: ${key}`);
    for (const p of def.properties) {
      const v = stored[p.key];
      if (v === undefined && p.scope === 'story') {
        delete props[p.key]; // not a Free Mode setting: neither filled in nor reported
      } else if (v === undefined) {
        if (!(p.type === 'number' && p.optional)) defaultsApplied++;
      } else if (props[p.key] !== v && !(p.type === 'number' && typeof v === 'number')) {
        invalidValues.push(`${name}: ${p.label} (${JSON.stringify(v)})`);
      }
    }
    nodes.push({ id: n.id, type: n.type, label, position, props });
  }
  const ids = new Set(nodes.map((n) => n.id));
  const edges: ArchitectureEdge[] = (raw.edges as ArchitectureEdge[]).filter(
    (e) => e && typeof e.id === 'string' && ids.has(e.source) && ids.has(e.target) && e.source !== e.target,
  );
  if (edges.length < raw.edges!.length) warnings.push(tx`${raw.edges!.length - edges.length} connection(s) referenced missing components and were skipped.`);
  const rawEnvs: unknown[] = Array.isArray(raw.settings?.environments) ? raw.settings!.environments : ['prod'];
  const envs = normalizeEnvironments(rawEnvs);
  const invalidEnvs = rawEnvs.filter((e) => normalizeEnvironmentName(e) === null);
  if (invalidEnvs.length) warnings.push(tx`Skipped environment name(s) that are not valid identifiers: ${invalidEnvs.map((e) => JSON.stringify(e)).join(', ')}.`);
  const scenarioId = typeof raw.scenarioId === 'string' && getScenario(raw.scenarioId) ? raw.scenarioId : null;
  if (typeof raw.scenarioId === 'string' && !scenarioId) warnings.push(tx`Scenario "${raw.scenarioId}" is not available; the design opens in free mode.`);
  const annotations = parseAnnotations((raw as { annotations?: unknown }).annotations, warnings);
  const unsupported = [...unsupportedCount].map(([type, count]) => ({ type, count }));
  const now = new Date().toISOString();
  const report: ImportReport = { fromVersion, migrated: notes, unsupported, unknownProps, invalidValues, defaultsApplied, warnings };
  const legacyWarnings = [
    ...notes,
    ...unsupported.map((u) => tx`Component type "${u.type}" (${u.count}) is not supported by this version; kept as a placeholder.`),
    ...warnings,
  ];
  return {
    ok: true,
    warnings: legacyWarnings,
    report,
    architecture: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      id: typeof raw.id === 'string' ? raw.id : `arch-import-${Date.now().toString(36)}`,
      name: typeof raw.name === 'string' && raw.name.trim() ? raw.name : tr('Imported architecture'),
      mode: scenarioId ? (raw.mode === 'free' ? 'free' : 'guided') : 'free',
      scenarioId,
      nodes,
      edges,
      annotations,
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
  // Colour by category (Arctic Blueprint light palette), matching the canvas.
  for (const [group, c] of Object.entries(PALETTE.light.cat)) lines.push(`  classDef cat_${group} fill:#ffffff,stroke:${c},stroke-width:2px,color:#242b27`);
  const byGroup = new Map<string, string[]>();
  for (const n of evaluation.graph.nodes) {
    const g = CATEGORY_GROUP[n.def.category];
    byGroup.set(g, [...(byGroup.get(g) ?? []), id(n.node.id)]);
  }
  for (const [g, ids] of byGroup) lines.push(`  class ${ids.join(',')} cat_${g}`);
  void arch;
  return lines.join('\n');
}

/** Bill of materials as CSV. */
export function toBillOfMaterials(arch: Architecture, evaluation: Evaluation): string {
  const csv = (v: string | number) => (typeof v === 'number' ? v.toFixed(2) : `"${v.replace(/"/g, '""')}"`);
  const rows = [[tr('Component'), tr('Service'), tr('Vendor'), tr('Category'), tr('Key configuration'), tr('Production USD/month'), tr('Non-production USD/month'), tr('Total USD/month')].map(csv).join(',')];
  for (const c of evaluation.cost.components) {
    const gn = evaluation.graph.get(c.nodeId)!;
    const config = gn.def.properties
      .slice(0, 4)
      .map((p) => `${p.label}: ${String(gn.props[p.key])}`)
      .join('; ');
    rows.push([c.name, gn.def.name, gn.def.vendor, CATEGORY_LABELS[gn.def.category], config, c.production, c.nonProduction, c.total].map(csv).join(','));
  }
  rows.push([csv('TOTAL'), '', '', '', csv(tx`Environments: ${arch.settings.environments.join('/')}`), csv(evaluation.cost.production), csv(evaluation.cost.nonProduction), csv(evaluation.cost.total)].join(','));
  return rows.join('\n');
}

/** Markdown architecture summary. */
export function toSummary(arch: Architecture, evaluation: Evaluation): string {
  const scenario = getScenario(arch.scenarioId);
  const { cost, validation, score, graph } = evaluation;
  const out: string[] = [`# ${arch.name}`, ''];
  out.push(scenario ? tx`**Scenario:** ${scenario.title} (${scenario.industry})` : tr('**Mode:** Free architecture'));
  out.push(tx`**Environments:** ${arch.settings.environments.join(', ')}`);
  out.push(tx`**Score:** ${score.overall}/100 — ${tr(score.grade)}`);
  out.push(tx`**Estimated monthly cost:** ${formatUSD(cost.total)}${cost.budget !== null ? tx` (${Math.round((cost.utilization ?? 0) * 100)}% of ${formatUSD(cost.budget)} budget)` : ''}`, '');
  out.push(tr('## Components'), '');
  for (const cat of CATEGORY_ORDER) {
    const members = graph.nodes.filter((n) => n.def.category === cat);
    if (!members.length) continue;
    out.push(`### ${CATEGORY_LABELS[cat]}`);
    for (const n of members) out.push(`- **${n.label}** (${n.def.name}) — ${n.def.tagline}`);
    out.push('');
  }
  out.push(tr('## Data and control flows'), '');
  for (const e of graph.edges) out.push(`- ${e.source.label} → ${e.target.label} (${e.label})`);
  if (validation.requirements.length) {
    out.push('', tr('## Requirements'), '');
    for (const r of validation.requirements) out.push(`- [${r.met ? 'x' : ' '}] ${r.title} *(${tr(r.priority)})* — ${r.detail}`);
  }
  out.push('', tr('## Open findings'), '');
  const open = validation.findings.filter((f) => f.severity !== 'passed');
  if (!open.length) out.push(tr('- None.'));
  for (const f of open) out.push(`- **${tr(f.severity).toUpperCase()}** ${f.title}${f.fix ? ` — ${f.fix}` : ''}`);
  out.push('', tr('## Strengths'), '', ...(score.strengths.length ? score.strengths.map((s) => `- ${s}`) : ['- —']));
  out.push('', `> ${tr(PRICING_DISCLAIMER)}`);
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
