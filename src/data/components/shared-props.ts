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

const ATTRIBUTION = {
  none: { value: 'none', label: 'Not attributed', hint: 'The bill shows the cost without a team' },
  tags: { value: 'tags', label: 'Custom tags', hint: 'For compute that is not serverless, and for SQL warehouses' },
  policy: { value: 'usage-policy', label: 'Serverless usage policy', hint: 'Adds the tags to serverless usage (Public Preview)' },
};
/** Story Mode only: who the bill says this compute belongs to. */
export const costAttributionProp = (...ways: ('tags' | 'policy')[]): PropertyDefinition => ({
  key: 'costAttribution', label: 'Cost attributed with', type: 'select', default: 'none', scope: 'story',
  options: [ATTRIBUTION.none, ...ways.map((w) => ATTRIBUTION[w])],
  help: 'In the billing data, tags show who spends. They do not limit what is spent.',
});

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

/**
 * AI Functions run on the compute that calls them (SQL warehouse, notebook, pipeline), so they are a
 * property of that compute, not a separate service. Task functions bill their inference separately.
 */
export const AI_FUNCTION_PROPS: PropertyDefinition[] = [
  {
    key: 'aiFunctions', label: 'AI Functions in this code', type: 'select', default: 'none', affects: ['cost', 'validation'],
    options: [
      { value: 'none', label: 'None' },
      { value: 'task', label: 'Task functions', hint: 'ai_classify, ai_extract, ai_parse_document…' },
      { value: 'ai-query', label: 'ai_query against a model endpoint', hint: 'Tokens billed on the endpoint' },
    ],
    help: 'AI Functions are not available on Classic SQL warehouses. The compute running the query is billed as usual; inference is billed separately.',
  },
  {
    key: 'aiFunctionWorkload', label: 'Main task', type: 'select', default: 'light', affects: ['cost'], visibleWhen: { prop: 'aiFunctions', eq: 'task' },
    options: [
      { value: 'light', label: 'Classify, sentiment or decide on short text' },
      { value: 'extract', label: 'Extract fields' },
      { value: 'parse', label: 'Parse documents (ai_parse_document)' },
    ],
  },
  {
    key: 'aiFunctionThousands', label: 'Rows or pages per month', type: 'number', default: 0, min: 0, max: 1000000, step: 10, unit: 'thousand', affects: ['cost'], visibleWhen: { prop: 'aiFunctions', eq: 'task' },
    help: 'Thousands of rows (or pages, for document parsing) processed per month.',
  },
];

export const AI_FUNCTIONS_GRANT: CapabilityGrant = { capability: 'ai-functions', when: { prop: 'aiFunctions', neq: 'none' } };

/** ai_query calls a model endpoint, which must exist. */
export const AI_QUERY_DEPENDENCY = {
  capability: 'model-serving' as const, severity: 'warning' as const, when: { prop: 'aiFunctions', eq: 'ai-query' },
  reason: 'ai_query calls a Model Serving endpoint (a Foundation Model API, a provisioned endpoint or an external model). Add the endpoint so its token cost is counted.',
};
