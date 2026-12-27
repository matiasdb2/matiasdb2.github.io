import type { EnterpriseNote } from '../../types';
import { tr } from '../../i18n/site';

/**
 * What an enterprise version of a design would add. The brief lists these once every scenario
 * requirement is met, and only those whose `presentWhen` check fails for the design. Easy scenarios
 * leave these out on purpose; Medium and Hard scenarios ask for them as requirements.
 */
export const ENTERPRISE_NOTES: EnterpriseNote[] = [
  {
    id: 'ent-private-network',
    title: tr('Private networking'),
    note: tr('An enterprise deployment keeps traffic off the public internet: private endpoints for storage and the workspace, a VNet-injected workspace or serverless network connectivity configuration, and controlled egress. The Hard scenarios practise this.'),
    presentWhen: { type: 'capability', capability: 'private-network' },
  },
  {
    id: 'ent-cicd',
    title: tr('Source control and automated deployment'),
    note: tr('Pipelines and notebooks belong in Git and reach production through a CI/CD pipeline, for example Azure DevOps with Declarative Automation Bundles (formerly Databricks Asset Bundles), with separate development and production environments.'),
    presentWhen: { type: 'all', checks: [{ type: 'capability', capability: 'source-control' }, { type: 'capability', capability: 'ci-cd' }, { type: 'environments', min: 2 }] },
  },
  {
    id: 'ent-monitoring',
    title: tr('Monitoring and alerting'),
    note: tr('Someone needs to know when a load fails before a report user does. Send diagnostics to Azure Monitor or Log Analytics, and route job failure notifications to an owner.'),
    presentWhen: { type: 'all', checks: [{ type: 'capability', capability: 'monitoring' }, { type: 'capability', capability: 'alerting' }] },
  },
  {
    id: 'ent-secrets',
    title: tr('Secrets management'),
    note: tr('Credentials for sources belong in Azure Key Vault or a Unity Catalog connection, never in notebooks or job parameters. Prefer managed identities where the source supports them.'),
    presentWhen: { type: 'capability', capability: 'secrets' },
  },
  {
    id: 'ent-access',
    title: tr('Fine-grained access control'),
    note: tr('With more users and sensitive columns, Unity Catalog row filters and column masks on top of Entra ID groups decide who sees what.'),
    presentWhen: { type: 'all', checks: [{ type: 'capability', capability: 'fine-grained-access' }, { type: 'capability', capability: 'identity' }] },
  },
  {
    id: 'ent-quality',
    title: tr('Data quality checks'),
    note: tr('Expectations in Lakeflow Declarative Pipelines, or data quality monitoring in Unity Catalog, catch broken or duplicated records before they reach a report.'),
    presentWhen: { type: 'capability', capability: 'data-quality' },
  },
  {
    id: 'ent-lineage-audit',
    title: tr('Lineage and audit'),
    note: tr('Unity Catalog system tables record lineage and access, which is how an enterprise answers "where did this number come from" and "who read this table".'),
    presentWhen: { type: 'all', checks: [{ type: 'capability', capability: 'lineage' }, { type: 'capability', capability: 'audit' }] },
  },
];
