import type { EnterpriseNote } from '../../types';

/**
 * What an enterprise version of a design would add. The brief lists these once every scenario
 * requirement is met, and only those whose `presentWhen` check fails for the design. Easy scenarios
 * leave these out on purpose; Medium and Hard scenarios ask for them as requirements.
 */
export const ENTERPRISE_NOTES: EnterpriseNote[] = [
  {
    id: 'ent-private-network',
    title: 'Private networking',
    note: 'An enterprise deployment keeps traffic off the public internet: private endpoints for storage and the workspace, a VNet-injected workspace or serverless network connectivity configuration, and controlled egress. The Hard scenarios practise this.',
    presentWhen: { type: 'capability', capability: 'private-network' },
  },
  {
    id: 'ent-cicd',
    title: 'Source control and automated deployment',
    note: 'Pipelines and notebooks belong in Git and reach production through a CI/CD pipeline, for example Azure DevOps with Declarative Automation Bundles (formerly Databricks Asset Bundles), with separate development and production environments.',
    presentWhen: { type: 'all', checks: [{ type: 'capability', capability: 'source-control' }, { type: 'capability', capability: 'ci-cd' }, { type: 'environments', min: 2 }] },
  },
  {
    id: 'ent-monitoring',
    title: 'Monitoring and alerting',
    note: 'Someone needs to know when a load fails before a report user does. Send diagnostics to Azure Monitor or Log Analytics, and route job failure notifications to an owner.',
    presentWhen: { type: 'all', checks: [{ type: 'capability', capability: 'monitoring' }, { type: 'capability', capability: 'alerting' }] },
  },
  {
    id: 'ent-secrets',
    title: 'Secrets management',
    note: 'Credentials for sources belong in Azure Key Vault or a Unity Catalog connection, never in notebooks or job parameters. Prefer managed identities where the source supports them.',
    presentWhen: { type: 'capability', capability: 'secrets' },
  },
  {
    id: 'ent-access',
    title: 'Fine-grained access control',
    note: 'With more users and sensitive columns, Unity Catalog row filters and column masks on top of Entra ID groups decide who sees what.',
    presentWhen: { type: 'all', checks: [{ type: 'capability', capability: 'fine-grained-access' }, { type: 'capability', capability: 'identity' }] },
  },
  {
    id: 'ent-quality',
    title: 'Data quality checks',
    note: 'Expectations in Lakeflow Declarative Pipelines, or data quality monitoring in Unity Catalog, catch broken or duplicated records before they reach a report.',
    presentWhen: { type: 'capability', capability: 'data-quality' },
  },
  {
    id: 'ent-lineage-audit',
    title: 'Lineage and audit',
    note: 'Unity Catalog system tables record lineage and access, which is how an enterprise answers "where did this number come from" and "who read this table".',
    presentWhen: { type: 'all', checks: [{ type: 'capability', capability: 'lineage' }, { type: 'capability', capability: 'audit' }] },
  },
];
