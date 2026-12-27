/**
 * Schema migrations for saved and exported architectures.
 *
 * Each step takes the raw document of one version and returns the next version plus
 * plain-language notes on what changed, so the import preview can show them.
 */
import { tr, tx } from '../i18n/site';

export const CURRENT_SCHEMA_VERSION = 2;

type Raw = Record<string, unknown> & { nodes?: unknown[]; profile?: Record<string, unknown> };

interface Step {
  from: number;
  migrate(doc: Raw): { doc: Raw; notes: string[] };
}

const STEPS: Step[] = [
  {
    // v2: retention "not stated" became explicit (null); 0 now means "no requirement".
    from: 1,
    migrate(doc) {
      const notes: string[] = [];
      const profile = doc.profile && typeof doc.profile === 'object' ? { ...doc.profile } : undefined;
      if (profile && profile.retentionYears === 0) {
        profile.retentionYears = null;
        notes.push(tr('Workload retention 0 meant "no explicit requirement" in version 1. It is now "not stated"; enter 0 if there really is no requirement.'));
      }
      const nodes = Array.isArray(doc.nodes) ? doc.nodes : [];
      const unsetAdls = nodes.filter((n) => {
        const node = n as { type?: unknown; props?: Record<string, unknown> };
        return node?.type === 'adls' && (!node.props || node.props.retentionYears === undefined);
      }).length;
      if (unsetAdls) notes.push(tx`${unsetAdls} ADLS node(s) had no retention saved and used to default to 3 years. Retention is now unset until you choose a value.`);
      return { doc: { ...doc, profile, schemaVersion: 2 }, notes };
    },
  },
];

/** Brings a raw document to the current schema version. Unknown or missing versions are treated as 1. */
export function migrateArchitecture(raw: Raw): { doc: Raw; fromVersion: number; notes: string[] } {
  const declared = Number(raw.schemaVersion);
  const fromVersion = Number.isInteger(declared) && declared >= 1 ? declared : 1;
  let doc = raw;
  const notes: string[] = [];
  if (fromVersion > CURRENT_SCHEMA_VERSION) {
    notes.push(tx`This file was saved by a newer version of the Studio (schema ${fromVersion}). Settings this version does not know are listed below and may be lost if you save.`);
    return { doc, fromVersion, notes };
  }
  for (const step of STEPS) {
    if (Number(doc.schemaVersion ?? 1) === step.from || (step.from === 1 && doc.schemaVersion === undefined)) {
      const r = step.migrate(doc);
      doc = r.doc;
      notes.push(...r.notes);
    }
  }
  return { doc, fromVersion, notes };
}
