/**
 * Starting points for the free-mode workload brief. A preset only fills the profile: every value
 * stays editable, and a field the preset does not decide is left "not stated" so the validator
 * still asks about it. Presets never add components to the design.
 */
import type { WorkloadProfile } from '../types';
import { DEFAULT_FREE_PROFILE } from './scenarios';
import { tr } from '../i18n/site';

export interface WorkloadPreset {
  id: string;
  label: string;
  description: string;
  profile: Partial<WorkloadProfile>;
}

export const WORKLOAD_PRESETS: WorkloadPreset[] = [
  {
    id: 'learning',
    label: tr('Learning / non-production'),
    description: tr('A sandbox to practise with. No production data, one environment, no retention or recovery targets.'),
    profile: {
      production: false, selfServiceBI: true, requiredEnvironments: 1, retentionYears: 0,
      residency: 'none', publicEgress: 'allowed', crossBorder: 'allowed', criticality: 'low', regionalOutage: 'tolerate',
    },
  },
  {
    id: 'standard',
    label: tr('Standard production'),
    description: tr('Internal reporting in production with development and production environments and quality checks.'),
    profile: {
      production: true, selfServiceBI: true, dataQuality: true, requiredEnvironments: 2,
      residency: 'none', criticality: 'medium', regionalOutage: 'tolerate',
    },
  },
  {
    id: 'sensitive',
    label: tr('Sensitive data'),
    description: tr('Production data with personal or financial fields: lineage, audit and three environments.'),
    profile: {
      production: true, sensitiveData: true, selfServiceBI: true, dataQuality: true, lineage: true, auditability: true,
      requiredEnvironments: 3, criticality: 'medium',
    },
  },
  {
    id: 'regulated-hybrid',
    label: tr('Regulated hybrid'),
    description: tr('A regulated organisation with on-premises sources, where only masked or aggregated data may leave the datacentre.'),
    profile: {
      production: true, onPremSources: true, sensitiveData: true, regulated: true, selfServiceBI: true, dataQuality: true,
      lineage: true, auditability: true, separationOfDuties: true, requiredEnvironments: 3,
      residency: 'masked-only', publicEgress: 'prohibited', crossBorder: 'prohibited', criticality: 'high',
    },
  },
  {
    id: 'mission-critical',
    label: tr('Mission-critical'),
    description: tr('The platform must keep running through a regional outage, with a four-hour recovery time and one hour of data loss at most.'),
    profile: {
      production: true, selfServiceBI: true, dataQuality: true, auditability: true, requiredEnvironments: 3,
      criticality: 'high', regionalOutage: 'survive', rtoHours: 4, rpoHours: 1,
    },
  },
];

/** The full profile a preset produces: the free-mode defaults with the preset's values on top. */
export function presetProfile(preset: WorkloadPreset): WorkloadProfile {
  return { ...DEFAULT_FREE_PROFILE, ...preset.profile };
}

const KEYS = (p: WorkloadProfile) => Object.keys(p).filter((k) => p[k as keyof WorkloadProfile] !== undefined).sort();

/** The preset whose profile equals `profile` exactly, or null once the user has edited it. */
export function matchingPreset(profile: WorkloadProfile): WorkloadPreset | null {
  return WORKLOAD_PRESETS.find((preset) => {
    const target = presetProfile(preset);
    const a = KEYS(profile);
    const b = KEYS(target);
    return a.length === b.length && a.every((k, i) => k === b[i] && profile[k as keyof WorkloadProfile] === target[k as keyof WorkloadProfile]);
  }) ?? null;
}
