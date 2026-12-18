/**
 * Environment names → roles. Designs may declare any environment names (dev, uat, qa,
 * staging, prd…); every engine module that reads `settings.environments` goes through
 * here so a name is never dropped or treated differently in one place than another.
 */

export type EnvironmentRole = 'development' | 'pre-production' | 'production';

const ROLE_ALIASES: Record<EnvironmentRole, readonly string[]> = {
  development: ['dev', 'development'],
  'pre-production': ['test', 'uat', 'qa', 'staging', 'stage', 'preprod', 'sit'],
  production: ['prod', 'production', 'prd'],
};

const ROLE_BY_NAME = new Map<string, EnvironmentRole>(
  (Object.entries(ROLE_ALIASES) as [EnvironmentRole, readonly string[]][]).flatMap(([role, names]) => names.map((n) => [n, role] as const)),
);

const ROLE_ORDER: Record<EnvironmentRole, number> = { development: 0, 'pre-production': 1, production: 2 };

/** Names accepted for an environment: lowercase letters, digits, "-" and "_", up to 24 characters. */
export const ENVIRONMENT_NAME_PATTERN = /^[a-z0-9][a-z0-9_-]{0,23}$/;

/** Trims and lowercases a name; returns null if it is not a usable environment name. */
export function normalizeEnvironmentName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw.trim().toLowerCase();
  return ENVIRONMENT_NAME_PATTERN.test(name) ? name : null;
}

/** The role a name plays, or null when the name is not a recognised alias. Case-insensitive. */
export function environmentRole(name: string): EnvironmentRole | null {
  return ROLE_BY_NAME.get(name.trim().toLowerCase()) ?? null;
}

/**
 * Normalises and de-duplicates a list of names, then orders them dev → pre-production → prod.
 * Unrecognised names are kept (between pre-production and production) in their original order.
 */
export function normalizeEnvironments(raw: readonly unknown[]): string[] {
  const names = [...new Set(raw.map(normalizeEnvironmentName).filter((n): n is string => n !== null))];
  const rank = (n: string) => {
    const role = environmentRole(n);
    return role === null ? 1.5 : ROLE_ORDER[role];
  };
  return names.map((n, i) => ({ n, i })).sort((a, b) => rank(a.n) - rank(b.n) || a.i - b.i).map((x) => x.n);
}

export interface EnvironmentSummary {
  /** Distinct declared environments, normalised. Every one is counted. */
  names: string[];
  count: number;
  /** Declared names whose role could not be inferred. */
  unrecognised: string[];
  hasProduction: boolean;
  /** Every environment except one, which is costed as production (also when none is named prod). */
  nonProductionCount: number;
}

export function summarizeEnvironments(envs: readonly string[]): EnvironmentSummary {
  const names = normalizeEnvironments(envs);
  const count = names.length;
  return {
    names,
    count,
    unrecognised: names.filter((n) => environmentRole(n) === null),
    hasProduction: names.some((n) => environmentRole(n) === 'production'),
    nonProductionCount: Math.max(0, count - 1),
  };
}
