/**
 * Property definitions shared by several components, so the same decision reads the
 * same way everywhere (identity, stored credentials, sensitive-data handling).
 */
import type { CapabilityGrant, PropertyDefinition } from '../../types';
import { tr } from '../../i18n/site';

/** How a service authenticates to the Azure resources it reads and writes. */
export function workloadIdentityProp(defaultValue: 'managed-identity' | 'unknown'): PropertyDefinition {
  return {
    key: 'identity', label: tr('Workload identity'), type: 'select', default: defaultValue, affects: ['validation'],
    options: [
      { value: 'managed-identity', label: tr('Managed identity'), hint: tr('No secret to store or rotate') },
      { value: 'sp-federated', label: tr('Service principal with certificate or federated credential'), hint: tr('No client secret') },
      { value: 'sp-secret', label: tr('Service principal with client secret'), hint: tr('Secret to store and rotate') },
      { value: 'unknown', label: tr('Not decided yet') },
    ],
    help: tr('The identity this service uses to reach storage, databases and other Azure resources. A managed identity removes the secret, not the need for permissions: grant it the narrowest data-plane role on each target.'),
  };
}

/** Whether code on this compute calls other systems with a stored credential (an API key, a password). */
export const EXTERNAL_CREDENTIALS_PROP: PropertyDefinition = {
  key: 'externalCredentials', label: tr('Calls other systems with a stored credential'), type: 'select', default: 'none', affects: ['validation'],
  options: [
    { value: 'none', label: tr('No'), hint: tr('Sources on the canvas carry their own authentication') },
    { value: 'secret', label: tr('Yes: an API key, password or client secret') },
    { value: 'unknown', label: tr('Not decided yet') },
  ],
  help: tr('Source systems drawn on the canvas declare their own authentication. Use this for anything else the code calls: an external API, a webhook, a partner system.'),
};

const ATTRIBUTION = {
  none: { value: 'none', label: tr('Not attributed'), hint: tr('The bill shows the cost without a team') },
  tags: { value: 'tags', label: tr('Custom tags'), hint: tr('For compute that is not serverless, and for SQL warehouses') },
  policy: { value: 'usage-policy', label: tr('Serverless usage policy'), hint: tr('Adds the tags to serverless usage (Public Preview)') },
};
/** Story Mode only: who the bill says this compute belongs to. */
export const costAttributionProp = (...ways: ('tags' | 'policy')[]): PropertyDefinition => ({
  key: 'costAttribution', label: tr('Cost attributed with'), type: 'select', default: 'none', scope: 'story',
  options: [ATTRIBUTION.none, ...ways.map((w) => ATTRIBUTION[w])],
  help: tr('In the billing data, tags show who spends. They do not limit what is spent.'),
});

/** How a processing step protects sensitive fields before data moves downstream. */
export const PII_PROTECTION_PROP: PropertyDefinition = {
  key: 'piiProtection', label: tr('Sensitive-field protection in this step'), type: 'select', default: 'none', affects: ['validation'],
  options: [
    { value: 'none', label: tr('None') },
    { value: 'mask', label: tr('Masking or redaction'), hint: tr('Irreversible: values removed or partly hidden') },
    { value: 'tokenize', label: tr('Tokenisation'), hint: tr('Reversible with the token vault or key') },
    { value: 'hash', label: tr('Hashing (pseudonymisation)'), hint: tr('Not anonymisation: low-variety values can be looked up') },
    { value: 'anonymise', label: tr('Aggregation or anonymisation'), hint: tr('Irreversible: no individual records remain') },
  ],
  help: tr('Protecting fields in the pipeline reduces what downstream users can see. It does not protect the raw layer it reads from: that still needs restricted access.'),
};

export const PII_PROTECTION_GRANT: CapabilityGrant = { capability: 'pipeline-protection', when: { prop: 'piiProtection', neq: 'none' } };

/** Plain-language description of a protection method, including whether it can be reversed. */
export const PII_METHOD_LABEL: Record<string, string> = {
  mask: tr('masking or redaction (irreversible)'),
  tokenize: tr('tokenisation (reversible with the token vault or key)'),
  hash: tr('hashing (pseudonymised, not anonymous)'),
  anonymise: tr('aggregation or anonymisation (irreversible)'),
};

/**
 * AI Functions run on the compute that calls them (SQL warehouse, notebook, pipeline), so they are a
 * property of that compute, not a separate service. Task functions bill their inference separately.
 */
export const AI_FUNCTION_PROPS: PropertyDefinition[] = [
  {
    key: 'aiFunctions', label: tr('AI Functions in this code'), type: 'select', default: 'none', affects: ['cost', 'validation'],
    options: [
      { value: 'none', label: tr('None') },
      { value: 'task', label: tr('Task functions'), hint: tr('ai_classify, ai_extract, ai_parse_document…') },
      { value: 'ai-query', label: tr('ai_query against a model endpoint'), hint: tr('Tokens billed on the endpoint') },
    ],
    help: tr('AI Functions are not available on Classic SQL warehouses. The compute running the query is billed as usual; inference is billed separately.'),
  },
  {
    key: 'aiFunctionWorkload', label: tr('Main task'), type: 'select', default: 'light', affects: ['cost'], visibleWhen: { prop: 'aiFunctions', eq: 'task' },
    options: [
      { value: 'light', label: tr('Classify, sentiment or decide on short text') },
      { value: 'extract', label: tr('Extract fields') },
      { value: 'parse', label: tr('Parse documents (ai_parse_document)') },
    ],
  },
  {
    key: 'aiFunctionThousands', label: tr('Rows or pages per month'), type: 'number', default: 0, min: 0, max: 1000000, step: 10, unit: tr('thousand'), affects: ['cost'], visibleWhen: { prop: 'aiFunctions', eq: 'task' },
    help: tr('Thousands of rows (or pages, for document parsing) processed per month.'),
  },
];

export const AI_FUNCTIONS_GRANT: CapabilityGrant = { capability: 'ai-functions', when: { prop: 'aiFunctions', neq: 'none' } };

/** ai_query calls a model endpoint, which must exist. */
export const AI_QUERY_DEPENDENCY = {
  capability: 'model-serving' as const, severity: 'warning' as const, when: { prop: 'aiFunctions', eq: 'ai-query' },
  reason: tr('ai_query calls a Model Serving endpoint (a Foundation Model API, a provisioned endpoint or an external model). Add the endpoint so its token cost is counted.'),
};
