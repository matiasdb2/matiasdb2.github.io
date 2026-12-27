/**
 * Documentation links cited by findings and learning notes. Microsoft Learn pages only;
 * reviewed December 2026. Product naming and availability change, so re-check these when
 * a rule changes.
 */
import type { DocLink } from '../types';
import { tr } from '../i18n/site';

const ms = (label: string, path: string): DocLink => ({ label, url: `https://learn.microsoft.com/en-us/${path}` });

export const DOCS = {
  managedIdentities: ms(tr('Managed identities for Azure resources'), 'entra/identity/managed-identities-azure-resources/overview'),
  databricksSecrets: ms(tr('Databricks secret management'), 'azure/databricks/security/secrets/'),
  keyVault: ms(tr('Azure Key Vault overview'), 'azure/key-vault/general/overview'),
  ucConnections: ms(tr('Lakeflow Connect managed connectors'), 'azure/databricks/ingestion/lakeflow-connect/'),
  ucExternalLocations: ms(tr('Unity Catalog storage credentials and external locations'), 'azure/databricks/data-governance/unity-catalog/manage-external-locations-and-credentials'),
  ucAdls: ms(tr('Connect ADLS Gen2 to Unity Catalog'), 'azure/databricks/getting-started/starter-journey/access-your-data/cloud-object-storage/azure'),
  ucRowColumn: ms(tr('Row filters and column masks'), 'azure/databricks/tables/row-and-column-filters'),
  ucAbac: ms(tr('Unity Catalog attribute-based access control'), 'azure/databricks/data-governance/unity-catalog/abac'),
  ucBestPractices: ms(tr('Unity Catalog best practices'), 'azure/databricks/data-governance/unity-catalog/best-practices'),
  ucVolumes: ms(tr('Unity Catalog volumes'), 'azure/databricks/data-governance/unity-catalog/create-volumes'),
  blobDataProtection: ms(tr('Azure Blob data protection overview'), 'azure/storage/blobs/data-protection-overview'),
  storageRedundancy: ms(tr('Azure Storage redundancy'), 'azure/storage/common/storage-redundancy'),
  vectorSearch: ms(tr('Databricks Vector Search'), 'azure/databricks/vector-search/vector-search'),
  foundationModels: ms(tr('Databricks Foundation Model APIs'), 'azure/databricks/machine-learning/foundation-model-apis/'),
  modelServing: ms(tr('Databricks Model Serving'), 'azure/databricks/machine-learning/model-serving/'),
  unityGateway: ms(tr('Unity Gateway (AI governance)'), 'azure/databricks/ai-gateway/'),
  aiFunctions: ms(tr('Databricks AI Functions'), 'azure/databricks/large-language-models/ai-functions'),
  databricksApps: ms(tr('Databricks Apps'), 'azure/databricks/dev-tools/databricks-apps/'),
  regionPairs: ms(tr('Azure region pairs and nonpaired regions'), 'azure/reliability/cross-region-replication-azure'),
  databricksNetworking: ms(tr('Azure Databricks networking'), 'azure/databricks/security/network/'),
  serverlessNetworking: ms(tr('Serverless compute plane networking'), 'azure/databricks/security/network/serverless-network-security/'),
  privateEndpointDns: ms(tr('Azure Private Endpoint DNS configuration'), 'azure/private-link/private-endpoint-dns'),
  storagePrivateEndpoints: ms(tr('Use private endpoints for Azure Storage'), 'azure/storage/common/storage-private-endpoints'),
  accessConnector: ms(tr('Use Azure managed identities in Unity Catalog to access storage'), 'azure/databricks/connect/unity-catalog/cloud-storage/azure-managed-identities'),
  rbacScope: ms(tr('Understand scope for Azure RBAC'), 'azure/role-based-access-control/scope-overview'),
  pim: ms(tr('What is Microsoft Entra Privileged Identity Management?'), 'entra/id-governance/privileged-identity-management/pim-configure'),
  appsAuth: ms(tr('Configure authorization in a Databricks app'), 'azure/databricks/dev-tools/databricks-apps/auth'),
  appsNetworking: ms(tr('Networking for Databricks Apps'), 'azure/databricks/dev-tools/databricks-apps/networking'),
  aiUsageTracking: ms(tr('Track model usage with Unity Gateway'), 'azure/databricks/ai-gateway/usage-tracking'),
  dashboardSharing: ms(tr('Share an AI/BI dashboard'), 'azure/databricks/dashboards/share/share'),
  azureBudgets: ms(tr('Create and manage budgets (Cost Management)'), 'azure/cost-management-billing/costs/tutorial-acm-create-budgets'),
  databricksBudgets: ms(tr('Create and monitor budgets (Azure Databricks)'), 'azure/databricks/admin/account-settings/budgets'),
  computePolicies: ms(tr('Create and manage classic compute policies'), 'azure/databricks/admin/clusters/policies'),
  usagePolicies: ms(tr('Attribute usage with serverless usage policies'), 'azure/databricks/admin/usage/budget-policies'),
  managedVsExternal: ms(tr('Unity Catalog managed and external tables and volumes'), 'azure/databricks/data-governance/unity-catalog/managed-versus-external'),
  bicep: ms(tr('What is Bicep?'), 'azure/azure-resource-manager/bicep/overview'),
} satisfies Record<string, DocLink>;
