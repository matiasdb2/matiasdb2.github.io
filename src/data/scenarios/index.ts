import type { Scenario, ScenarioDifficulty, WorkloadProfile } from '../../types';
import { manufacturingScenario } from './manufacturing';
import { financialScenario } from './financial';
import { retailScenario } from './retail';
import { EASY_SCENARIOS } from './easy';
import { MEDIUM_SCENARIOS } from './medium';
import { HARD_SCENARIOS } from './hard';
import { localize } from '../../i18n/site';

/**
 * Scenario library. To add a scenario, create a Scenario object (see manufacturing.ts
 * for a complete example) and append it here. No engine or UI changes are needed:
 * requirement checks are declarative and generic rules read the scenario profile.
 */
export const SCENARIOS: Scenario[] = localize([...EASY_SCENARIOS, retailScenario, manufacturingScenario, ...MEDIUM_SCENARIOS, financialScenario, ...HARD_SCENARIOS], ['value']);

// i18n: Easy|difficulty | Medium|difficulty | Hard|difficulty
export const SCENARIO_DIFFICULTIES: ScenarioDifficulty[] = ['Easy', 'Medium', 'Hard'];

export function getScenario(id: string | null | undefined): Scenario | undefined {
  if (!id) return undefined;
  return SCENARIOS.find((s) => s.id === id);
}

/** Default workload context for free architecture mode (editable in the Studio). */
export const DEFAULT_FREE_PROFILE: WorkloadProfile = {
  production: true,
  streaming: false,
  onPremSources: false,
  sensitiveData: false,
  regulated: false,
  selfServiceBI: true,
  dataQuality: false,
  lineage: false,
  auditability: false,
  separationOfDuties: false,
  aiWorkloads: false,
  seasonalPeaks: false,
  requiredEnvironments: 2,
  retentionYears: null,
  peakIngressMBps: 0,
  dailyBatchTB: 0,
  streamingLatencySeconds: 0,
};
