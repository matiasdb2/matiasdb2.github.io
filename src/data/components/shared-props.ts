/**
 * Property definitions shared by several components, so the same decision reads the
 * same way everywhere (identity, stored credentials, sensitive-data handling).
 */
import type { CapabilityGrant, PropertyDefinition } from '../../types';

/** How a service authenticates to the Azure resources it reads and writes. */
export function workloadIdentityProp(defaultValue: 'managed-identity' | 'unknown'): PropertyDefinition {
  return {
    key: 'identity', label: 'Workload identity', type: 'select', default: defaultValue, affects: ['validation'],
    options: [
      { value: 'managed-identity', label: 'Managed identity', hint: 'No secret to store or rotate' },
      { value: 'sp-federated', label: 'Service principal with certificate or federated credential', hint: 'No client secret' },
      { value: 'sp-secret', label: 'Service principal with client secret', hint: 'Secret to store and rotate' },
      { value: 'unknown', label: 'Not decided yet' },
    ],
    help: 'The identity this service uses to reach storage, databases and other Azure resources. A managed identity removes the secret, not the need for permissions: grant it the narrowest data-plane role on each target.',
  };
}

/** Whether code on this compute calls other systems with a stored credential (an API key, a password). */
export const EXTERNAL_CREDENTIALS_PROP: PropertyDefinition = {
  key: 'externalCredentials', label: 'Calls other systems with a stored credential', type: 'select', default: 'none', affects: ['validation'],
  options: [
    { value: 'none', label: 'No', hint: 'Sources on the canvas carry their own authentication' },
    { value: 'secret', label: 'Yes: an API key, password or client secret' },
    { value: 'unknown', label: 'Not decided yet' },
  ],
  help: 'Source systems drawn on the canvas declare their own authentication. Use this for anything else the code calls: an external API, a webhook, a partner system.',
};

/** How a processing step protects sensitive fields before data moves downstream. */
export const PII_PROTECTION_PROP: PropertyDefinition = {
  key: 'piiProtection', label: 'Sensitive-field protection in this step', type: 'select', default: 'none', affects: ['validation'],
  options: [
    { value: 'none', label: 'None' },
    { value: 'mask', label: 'Masking or redaction', hint: 'Irreversible: values removed or partly hidden' },
    { value: 'tokenize', label: 'Tokenisation', hint: 'Reversible with the token vault or key' },
    { value: 'hash', label: 'Hashing (pseudonymisation)', hint: 'Not anonymisation: low-variety values can be looked up' },
    { value: 'anonymise', label: 'Aggregation or anonymisation', hint: 'Irreversible: no individual records remain' },
  ],
  help: 'Protecting fields in the pipeline reduces what downstream users can see. It does not protect the raw layer it reads from: that still needs restricted access.',
};

export const PII_PROTECTION_GRANT: CapabilityGrant = { capability: 'pipeline-protection', when: { prop: 'piiProtection', neq: 'none' } };

/** Plain-language description of a protection method, including whether it can be reversed. */
export const PII_METHOD_LABEL: Record<string, string> = {
  mask: 'masking or redaction (irreversible)',
  tokenize: 'tokenisation (reversible with the token vault or key)',
  hash: 'hashing (pseudonymised, not anonymous)',
  anonymise: 'aggregation or anonymisation (irreversible)',
};
