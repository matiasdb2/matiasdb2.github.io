/**
 * Root causes: one missing decision often raises several findings. "No catalog" also makes every
 * component that depends on a catalog fail its dependency check. The follow-on findings stay
 * visible (they say which components are affected) but point at their cause and are left out of
 * the score, so a single gap is not penalised several times.
 */
import type { Finding } from '../types';

interface RootCause {
  /** The finding that states the underlying gap. */
  cause: string;
  /** Findings that follow from it while it is open. */
  covers: RegExp;
}

export const ROOT_CAUSES: RootCause[] = [
  { cause: 'governance:catalog-missing', covers: /^dependency:[^:]+:catalog(:connected)?$/ },
  { cause: 'storage-foundation:no-delta', covers: /^dependency:[^:]+:table-format(:connected)?$/ },
  { cause: 'identity:missing', covers: /^dependency:[^:]+:identity(:connected)?$/ },
  { cause: 'monitoring:missing', covers: /^monitoring:no-alerts$/ },
  { cause: 'cicd:no-git', covers: /^environments:manual-promotion$/ },
];

const open = (f: Finding) => f.severity !== 'passed' && f.severity !== 'unknown';

export function linkRootCauses(findings: Finding[]): Finding[] {
  const byId = new Map(findings.map((f) => [f.id, f]));
  return findings.map((f) => {
    if (!open(f)) return f;
    for (const rc of ROOT_CAUSES) {
      const cause = byId.get(rc.cause);
      if (cause && cause !== f && open(cause) && rc.covers.test(f.id)) return { ...f, rootCause: { id: cause.id, title: cause.title } };
    }
    return f;
  });
}
