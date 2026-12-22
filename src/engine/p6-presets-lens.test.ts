import { describe, expect, it } from 'vitest';
import { WORKLOAD_PRESETS, matchingPreset, presetProfile } from '../data/workload-presets';
import { AZ104_COMPONENTS, az104ForComponent, az104ForFinding } from '../data/az104';
import { getComponent } from '../data/components';
import { DEFAULT_FREE_PROFILE } from '../data/scenarios';
import { design, finding } from './test-support/design';

describe('workload presets', () => {
  it('each preset fills a complete profile that it can be recognised by', () => {
    for (const p of WORKLOAD_PRESETS) {
      const profile = presetProfile(p);
      for (const key of Object.keys(DEFAULT_FREE_PROFILE)) expect(profile, `${p.id}.${key}`).toHaveProperty(key);
      expect(matchingPreset(profile)?.id).toBe(p.id);
    }
  });

  it('an edited profile no longer matches its preset', () => {
    const profile = { ...presetProfile(WORKLOAD_PRESETS[0]), lineage: true };
    expect(matchingPreset(profile)).toBeNull();
    expect(matchingPreset({ ...presetProfile(WORKLOAD_PRESETS[4]), rtoHours: undefined })).toBeNull();
  });

  it('presets leave undecided fields unset, so the validator still asks', () => {
    const sensitive = presetProfile(WORKLOAD_PRESETS.find((p) => p.id === 'sensitive')!);
    expect(sensitive.residency).toBeUndefined();
    expect(sensitive.retentionYears).toBeNull();
  });

  it('the regulated hybrid preset makes the residency rule apply', () => {
    const a = design([['src', 'source-sqlserver', { location: 'onprem' }]], [], presetProfile(WORKLOAD_PRESETS.find((p) => p.id === 'regulated-hybrid')!));
    expect(finding(a, 'residency:breach:src')?.severity).toBe('error');
  });
});

describe('residency scope per source', () => {
  it('a source outside the requirement may leave raw', () => {
    const a = design([['src', 'source-sqlserver', { location: 'onprem', restricted: false }]], [], { residency: 'masked-only' });
    expect(finding(a, 'residency:breach:src')).toBeUndefined();
    expect(finding(a, 'residency:out-of-scope:src')?.severity).toBe('passed');
  });

  it('sources are covered by default', () => {
    const a = design([['src', 'source-oracle', { location: 'onprem' }]], [], { residency: 'data-onprem' });
    expect(finding(a, 'residency:breach:src')?.severity).toBe('error');
  });
});

describe('AZ-104 lens', () => {
  it('maps only components that exist', () => {
    for (const type of Object.keys(AZ104_COMPONENTS)) expect(getComponent(type), type).toBeDefined();
  });

  it('has no note for services the study guide does not list', () => {
    for (const type of ['key-vault', 'expressroute-gateway', 'vpn-gateway', 'terraform', 'databricks-compute']) expect(az104ForComponent(type), type).toBeUndefined();
  });

  it('matches findings by id prefix', () => {
    expect(az104ForFinding('network:dns')?.group).toBe('networking');
    expect(az104ForFinding('monitoring:diagnostics')?.skills).toEqual(['Configure log settings in Azure Monitor']);
    expect(az104ForFinding('monitoring:no-alerts')?.group).toBe('monitoring');
    expect(az104ForFinding('budget:high-range')?.group).toBe('identity');
    expect(az104ForFinding('governance:lineage')).toBeUndefined();
  });
});
