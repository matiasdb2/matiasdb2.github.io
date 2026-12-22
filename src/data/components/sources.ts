/**
 * Source systems: where data comes from. They are not part of the platform, so they cost
 * nothing here; each one declares how it is ingested (method), and the `sources` rule
 * checks that the design contains the component that method needs.
 */
import type { ComponentDefinition, LearningContent, PropertyDefinition } from '../../types';
import { INGESTION_METHODS, LOCATION_OPTIONS, SOURCE_AUTH_OPTIONS, SOURCE_SPECS } from '../source-catalog';

interface SourceInput {
  type: string;
  name: string;
  shortName: string;
  icon: string;
  tagline: string;
  description: string;
  extraProps?: PropertyDefinition[];
  useCases: string[];
  limitations: string[];
  bestPractices: string[];
  learn: Omit<LearningContent, 'costImpact' | 'integrations'> & { costImpact?: string; integrations: string[] };
}

function source(input: SourceInput): ComponentDefinition {
  const spec = SOURCE_SPECS[input.type];
  const properties: PropertyDefinition[] = [];
  if (spec.locations.length > 1) {
    properties.push({
      key: 'location', label: 'Where it runs', type: 'select', default: spec.locations[0], affects: ['validation'],
      options: spec.locations.map((l) => LOCATION_OPTIONS[l]),
      help: 'On-premises sources can only be reached through a self-hosted runtime, a gateway or classic compute with a private route to the datacentre, unless the source pushes files out.',
    });
  }
  if (spec.locations.includes('onprem')) {
    properties.push({
      key: 'leavesAs', label: 'Data leaves the datacentre as', type: 'select', default: 'raw', affects: ['validation'],
      visibleWhen: spec.locations[0] === 'onprem' ? undefined : { prop: 'location', eq: 'onprem' },
      options: [
        { value: 'raw', label: 'Raw records' },
        { value: 'masked', label: 'Masked or tokenised before export', hint: 'Masking runs on-premises, before data crosses the boundary.' },
        { value: 'aggregated', label: 'Aggregated only', hint: 'Only summaries leave; no row-level data.' },
      ],
      help: 'Checked against the residency requirement in the workload brief. The Studio cannot see the on-premises step; this records what your design commits to.',
    });
    properties.push({
      key: 'restricted', label: 'Covered by the residency requirement', type: 'boolean', default: true, affects: ['validation'],
      visibleWhen: spec.locations[0] === 'onprem' ? undefined : { prop: 'location', eq: 'onprem' },
      help: 'Residency rules can differ by business unit or data domain. Turn this off only when the brief says this system’s data may leave the datacentre; the residency check then skips it.',
    });
  }
  properties.push(...(input.extraProps ?? []));
  properties.push({
    key: 'method', label: 'Ingestion method', type: 'select', default: spec.methods[0], affects: ['validation'],
    options: spec.methods.map((m) => ({ value: m, label: INGESTION_METHODS[m].label, hint: INGESTION_METHODS[m].hint })),
    help: 'Connect the source to the component that implements this method. The first option is the usual recommendation.',
  });
  properties.push({
    key: 'authentication', label: 'Authentication', type: 'select', default: spec.auth[0], affects: ['validation'],
    options: [...spec.auth, 'unknown' as const].map((a) => SOURCE_AUTH_OPTIONS[a]),
    help: 'How the platform signs in to the source. Passwords, keys and client secrets must be stored somewhere safe: a Unity Catalog connection (Lakeflow Connect, federation) or Key Vault. Entra ID with a managed identity leaves no secret to store, but the identity still needs permissions on the source.',
  });
  return {
    type: input.type,
    name: input.name,
    shortName: input.shortName,
    vendor: 'external',
    category: 'sources',
    icon: input.icon,
    tagline: input.tagline,
    description: input.description,
    capabilities: ['data-source'],
    properties,
    dependencies: [],
    graph: { acceptsData: false, emitsData: true },
    environmentScoped: false,
    pricingKey: 'external-source',
    costCharacteristics: 'Not costed: the source system is licensed and operated outside the platform. Its ingestion method drives cost (connector DBUs, ADF activities, federation queries on a warehouse).',
    useCases: input.useCases,
    limitations: input.limitations,
    bestPractices: input.bestPractices,
    learn: {
      ...input.learn,
      costImpact: input.learn.costImpact ?? 'No platform cost of its own. Managed connectors and federation bill as Databricks compute; ADF bills per activity and data movement.',
      integrations: input.learn.integrations,
    },
  };
}

export const sourceComponents: ComponentDefinition[] = [
  source({
    type: 'source-sqlserver',
    name: 'SQL Server database',
    shortName: 'SQL Server',
    icon: 'Database',
    tagline: 'On-prem or cloud SQL Server as a source',
    description: 'A Microsoft SQL Server database, often an ERP or line-of-business system in the datacentre. Lakeflow Connect replicates it with change tracking or CDC; Lakehouse Federation queries it in place.',
    useCases: ['ERP and line-of-business replication', 'Operational data store (ODS) offload', 'Ad-hoc joins between lakehouse and operational data'],
    limitations: ['CDC or change tracking must be enabled on the source tables', 'Federation queries add load to the production database'],
    bestPractices: ['Prefer CDC over full reloads', 'Read from a replica or secondary where possible', 'Store credentials in a Unity Catalog connection or Key Vault'],
    learn: {
      what: 'A relational source that most enterprise data platforms start from.',
      why: 'Choosing between copy (Lakeflow Connect, ADF) and query-in-place (federation) is one of the first architecture decisions.',
      whenToUse: ['Lakeflow Connect: you need a governed, incremental Delta copy', 'Federation: low query volume, data must stay in the source', 'ADF: you already run ADF with a self-hosted IR'],
      whenNotToUse: ['Federation for heavy BI workloads: it pushes load onto the OLTP system'],
      alternatives: [{ name: 'Export to ADLS', note: 'Scheduled extracts written to storage and picked up by Auto Loader avoid inbound network access.' }],
      tradeoffs: ['Copy gives performance and history; federation gives freshness without storage', 'On-prem sources need ExpressRoute or VPN for any inbound method'],
      securityImpact: 'Use a least-privilege login, keep the credential in Unity Catalog or Key Vault, and keep traffic on a private route.',
      integrations: ['Lakeflow Connect', 'Lakehouse Federation', 'Azure Data Factory'],
    },
  }),
  source({
    type: 'source-oracle',
    name: 'Oracle Database',
    shortName: 'Oracle',
    icon: 'Database',
    tagline: 'Oracle ERP or warehouse as a source',
    description: 'An Oracle database (E-Business Suite, custom ERP or a legacy warehouse). ADF with a self-hosted IR is the established path; the Lakeflow Connect Oracle CDC connector is in Beta; federation queries it in place.',
    useCases: ['Legacy ERP and finance systems', 'Oracle warehouse migration to the lakehouse'],
    limitations: ['The Lakeflow Connect Oracle connector is in Beta (not production-supported)', 'LogMiner-based CDC needs supplemental logging on the source'],
    bestPractices: ['Use ADF or file exports for production until the connector is supported', 'Agree CDC configuration with the DBA early'],
    learn: {
      what: 'A relational source common in finance and manufacturing.',
      why: 'Oracle is the source where the managed connector is newest, so the architecture choice matters more.',
      whenToUse: ['ADF + self-hosted IR for production loads today', 'Federation for occasional lookups', 'Lakeflow Connect (Beta) for evaluation'],
      whenNotToUse: ['Beta connectors in a regulated production workload'],
      alternatives: [{ name: 'File export', note: 'Data Pump or scheduled extracts to ADLS, then Auto Loader.' }],
      tradeoffs: ['Managed CDC simplifies operations but is early-stage', 'ADF needs a self-hosted IR you must run and patch'],
      securityImpact: 'Least-privilege read user; CDC needs extra grants that the DBA should review.',
      integrations: ['Azure Data Factory', 'Lakeflow Connect (Beta)', 'Lakehouse Federation'],
    },
  }),
  source({
    type: 'source-postgres-mysql',
    name: 'PostgreSQL / MySQL database',
    shortName: 'PostgreSQL / MySQL',
    icon: 'DatabaseZap',
    tagline: 'Open-source operational databases',
    description: 'A PostgreSQL or MySQL database, self-hosted or managed (Azure Database for PostgreSQL / MySQL). Lakeflow Connect reads its change log (PostgreSQL is in Public Preview); federation queries it in place.',
    extraProps: [
      { key: 'engine', label: 'Engine', type: 'select', default: 'postgresql', affects: ['validation'], options: [
        { value: 'postgresql', label: 'PostgreSQL' },
        { value: 'mysql', label: 'MySQL' },
      ] },
    ],
    useCases: ['Application databases behind web products', 'Microservice data consolidation'],
    limitations: ['CDC needs logical replication (PostgreSQL) or binlog (MySQL) enabled'],
    bestPractices: ['Replicate from a read replica', 'Watch replication-slot growth on PostgreSQL'],
    learn: {
      what: 'Open-source relational sources behind many applications.',
      why: 'App teams often own these; CDC avoids putting batch load on them.',
      whenToUse: ['Lakeflow Connect for incremental copies', 'Federation for small, occasional queries'],
      whenNotToUse: ['Full-table reloads of large, busy tables'],
      alternatives: [{ name: 'Azure Data Factory', note: 'Copy activity with watermark columns.' }],
      tradeoffs: ['CDC is efficient but needs database configuration changes'],
      securityImpact: 'Use a dedicated replication user and private endpoints for managed Azure databases.',
      integrations: ['Lakeflow Connect', 'Lakehouse Federation', 'Azure Data Factory'],
    },
  }),
  source({
    type: 'source-sap',
    name: 'SAP (S/4HANA, ECC, BW)',
    shortName: 'SAP',
    icon: 'Building2',
    tagline: 'SAP ERP and BW as a source',
    description: 'SAP S/4HANA, ECC or BW. With SAP Business Data Cloud, the SAP BDC connector for Azure Databricks shares SAP data products into Unity Catalog without copying. Otherwise ADF SAP connectors (ODP / CDC, table, BW) or file extracts are the usual paths. Lakeflow Connect has no SAP connector.',
    useCases: ['Finance, supply-chain and sales analytics on SAP data', 'Combining SAP with non-SAP data in the lakehouse'],
    limitations: ['SAP BDC requires an SAP Business Data Cloud subscription', 'SAP licensing may restrict direct table extraction; check with the SAP team'],
    bestPractices: ['Prefer SAP BDC data products or ODP-based extraction over raw table reads', 'Keep SAP semantics (units, currencies) in the silver layer'],
    learn: {
      what: 'The most common ERP in large enterprises.',
      why: 'SAP extraction is often the hardest part of a data platform: licensing, semantics and network all matter.',
      whenToUse: ['SAP BDC connector: you run SAP Business Data Cloud', 'ADF SAP ODP connector: classic on-prem SAP with a self-hosted IR', 'File export: SAP already produces extracts'],
      whenNotToUse: ['Custom RFC or JDBC code against SAP tables: hard to support and often against licence terms'],
      alternatives: [{ name: 'File export to ADLS', note: 'SAP-side jobs write extracts that Auto Loader ingests.' }],
      tradeoffs: ['Zero-copy sharing keeps SAP the system of record but depends on BDC', 'ADF extraction is proven but needs a self-hosted IR and SAP-side setup'],
      securityImpact: 'SAP data is often sensitive (HR, finance); apply Unity Catalog row filters and column masks.',
      integrations: ['SAP BDC connector (Unity Catalog)', 'Azure Data Factory SAP connectors', 'ADLS Gen2'],
    },
  }),
  source({
    type: 'source-snowflake',
    name: 'Snowflake',
    shortName: 'Snowflake',
    icon: 'Snowflake',
    tagline: 'Another data warehouse as a source',
    description: 'A Snowflake account holding data you need in the lakehouse. Lakehouse Federation queries it in place (query or catalog federation); ADF or a Snowflake unload to ADLS copies it.',
    useCases: ['Coexistence during a warehouse migration', 'Joining Snowflake-owned data with lakehouse data'],
    limitations: ['Federated queries consume Snowflake credits as well as Databricks compute'],
    bestPractices: ['Federate during migration, then move tables with a planned cutover', 'Push filters down to reduce data transfer'],
    learn: {
      what: 'A cloud data warehouse that may sit alongside the lakehouse.',
      why: 'Most migrations run both platforms for a while; federation avoids building throwaway pipelines.',
      whenToUse: ['Federation for migration and occasional cross-platform joins', 'Unload to ADLS for bulk one-off moves'],
      whenNotToUse: ['Federation for heavy, repeated BI queries: pay twice and add latency'],
      alternatives: [{ name: 'Azure Data Factory', note: 'Snowflake connector for scheduled copies.' }],
      tradeoffs: ['Query in place versus duplicate storage and pipelines'],
      securityImpact: 'Use a service user with key-pair or OAuth auth stored in the Unity Catalog connection.',
      integrations: ['Lakehouse Federation', 'Azure Data Factory', 'ADLS Gen2 (unload stage)'],
    },
  }),
  source({
    type: 'source-salesforce',
    name: 'Salesforce',
    shortName: 'Salesforce',
    icon: 'Cloud',
    tagline: 'CRM data from Salesforce',
    description: 'Salesforce Sales, Service and other clouds. The Lakeflow Connect Salesforce connector reads objects incrementally into Unity Catalog; ADF and custom API code are alternatives.',
    useCases: ['Customer 360 and pipeline analytics', 'Joining CRM with ERP and product data'],
    limitations: ['Salesforce API limits apply to every ingestion method', 'Connection setup uses OAuth through the UI'],
    bestPractices: ['Ingest only the objects you need', 'Schedule around API quota peaks'],
    learn: {
      what: 'The most common CRM source.',
      why: 'Managed connectors handle incremental reads and schema changes so you do not maintain API code.',
      whenToUse: ['Lakeflow Connect for most designs'],
      whenNotToUse: ['Custom API code when a managed connector covers the objects'],
      alternatives: [{ name: 'Azure Data Factory', note: 'Salesforce connector, if ADF already orchestrates the platform.' }],
      tradeoffs: ['Managed connector versus control over every API call'],
      securityImpact: 'Use an integration user with read-only profile permissions.',
      integrations: ['Lakeflow Connect', 'Azure Data Factory'],
    },
  }),
  source({
    type: 'source-dynamics',
    name: 'Dynamics 365 / Dataverse',
    shortName: 'Dynamics 365',
    icon: 'Briefcase',
    tagline: 'Microsoft business apps as a source',
    description: 'Dynamics 365 and Dataverse tables. The Lakeflow Connect connector reads the Azure Synapse Link export in ADLS Gen2; ADF has a Dataverse connector.',
    useCases: ['Sales, service and finance analytics on Dynamics', 'Combining Dynamics with other ERP data'],
    limitations: ['Requires Azure Synapse Link for Dataverse to export to ADLS'],
    bestPractices: ['Export only the tables you need through Synapse Link', 'Keep the export storage account in the same region'],
    learn: {
      what: 'Microsoft CRM and ERP apps on Dataverse.',
      why: 'The export-based path avoids API limits and puts the data in your own storage first.',
      whenToUse: ['Lakeflow Connect once Synapse Link is set up'],
      whenNotToUse: ['Polling the Dataverse API for large tables'],
      alternatives: [{ name: 'Azure Data Factory', note: 'Dataverse connector for smaller, scheduled copies.' }],
      tradeoffs: ['Export-based ingestion adds a storage hop but scales better'],
      securityImpact: 'Restrict the export storage account with private endpoints and managed identity.',
      integrations: ['Lakeflow Connect', 'Azure Synapse Link', 'ADLS Gen2'],
    },
  }),
  source({
    type: 'source-saas-app',
    name: 'SaaS application',
    shortName: 'SaaS app',
    icon: 'Contact',
    tagline: 'Workday, ServiceNow, NetSuite, HubSpot, GA4 or any other API',
    description: 'A SaaS application. Workday reports, ServiceNow, NetSuite, HubSpot and Google Analytics 4 have Lakeflow Connect connectors; for any other application, pick Other and name it in the label, then use ADF or custom API code.',
    extraProps: [
      { key: 'app', label: 'Application', type: 'select', default: 'workday', affects: ['validation'], options: [
        { value: 'workday', label: 'Workday (reports)' },
        { value: 'servicenow', label: 'ServiceNow' },
        { value: 'netsuite', label: 'NetSuite' },
        { value: 'hubspot', label: 'HubSpot' },
        { value: 'ga4', label: 'Google Analytics 4' },
        { value: 'other', label: 'Other (no managed connector)', hint: 'For example Freshdesk or Zendesk' },
      ] },
      { key: 'incremental', label: 'Extraction', type: 'select', default: 'cursor', affects: ['validation'], options: [
        { value: 'cursor', label: 'Incremental (changed since the last run)' },
        { value: 'full', label: 'Full extract every run' },
        { value: 'unknown', label: 'Not known yet' },
      ], help: 'Full extracts are simple but hit API rate limits and grow with the data. Some APIs keep only a limited history, so a missed window cannot be fetched again.' },
    ],
    useCases: ['HR, IT service and marketing analytics'],
    limitations: ['Vendor API limits and authentication models differ per app'],
    bestPractices: ['Use a dedicated integration account per app', 'Check the connector page for supported objects first'],
    learn: {
      what: 'Business applications hosted by their vendor and reached through an API.',
      why: 'Managed connectors remove most custom API code, which is the most fragile part of ingestion.',
      whenToUse: ['Lakeflow Connect when the app has a connector'],
      whenNotToUse: ['Custom code for apps that have a managed connector'],
      alternatives: [{ name: 'Custom code', note: 'A Lakeflow job or Azure Function calling the REST API, for apps without a connector.' }],
      tradeoffs: ['Managed connector versus flexibility over the API'],
      securityImpact: 'Store OAuth tokens or API keys in a Unity Catalog connection or Key Vault.',
      integrations: ['Lakeflow Connect', 'Azure Data Factory', 'Azure Functions'],
    },
  }),
  source({
    type: 'source-sharepoint',
    name: 'SharePoint / OneDrive',
    shortName: 'SharePoint',
    icon: 'Share2',
    tagline: 'Documents, spreadsheets and lists',
    description: 'Files and lists in SharePoint Online (or OneDrive, whose connector is in Beta). The Lakeflow Connect connector ingests documents and lists into Unity Catalog; ADF or Microsoft Graph API code are alternatives.',
    extraProps: [
      { key: 'library', label: 'Library', type: 'select', default: 'sharepoint', affects: ['validation'], options: [
        { value: 'sharepoint', label: 'SharePoint sites' },
        { value: 'onedrive', label: 'OneDrive', hint: 'Beta' },
      ] },
    ],
    useCases: ['Business-maintained spreadsheets and reference data', 'Documents for RAG and AI search'],
    limitations: ['Spreadsheets maintained by hand need data-quality checks', 'Access is governed by Microsoft Entra ID app permissions'],
    bestPractices: ['Scope the Entra app to the sites you need', 'Add expectations on spreadsheet-derived tables'],
    learn: {
      what: 'Microsoft 365 document storage.',
      why: 'Much reference data and most unstructured content for AI lives in SharePoint.',
      whenToUse: ['Lakeflow Connect for files and lists', 'Graph API code for unusual metadata needs'],
      whenNotToUse: ['Copying files by hand into storage'],
      alternatives: [{ name: 'Azure Data Factory', note: 'SharePoint Online List and HTTP connectors.' }],
      tradeoffs: ['Managed ingestion versus fine control through Graph'],
      securityImpact: 'Grant the Entra app site-scoped permissions only; documents may carry sensitive content.',
      integrations: ['Lakeflow Connect', 'Microsoft Entra ID', 'Vector Search (documents)'],
    },
  }),
  source({
    type: 'source-google-drive',
    name: 'Google Drive',
    shortName: 'Google Drive',
    icon: 'HardDrive',
    tagline: 'Files in Google Drive',
    description: 'Files shared in Google Drive. The Lakeflow Connect Google Drive connector ingests them into Unity Catalog; custom API code is the alternative.',
    useCases: ['Spreadsheets and documents from teams on Google Workspace'],
    limitations: ['Needs a Google service account with access to the shared drives'],
    bestPractices: ['Use shared drives rather than personal folders', 'Validate spreadsheet schemas'],
    learn: {
      what: 'Google Workspace file storage.',
      why: 'Teams on Google Workspace keep reference data and documents here.',
      whenToUse: ['Lakeflow Connect for regular file ingestion'],
      whenNotToUse: ['Data that changes per row at high frequency: use a database'],
      alternatives: [{ name: 'Custom code', note: 'Drive API from a Lakeflow job.' }],
      tradeoffs: ['Managed connector versus custom API handling'],
      securityImpact: 'Limit the service account to the drives you ingest.',
      integrations: ['Lakeflow Connect', 'Lakeflow Jobs'],
    },
  }),
  source({
    type: 'source-sftp',
    name: 'SFTP / file server',
    shortName: 'SFTP',
    icon: 'FolderSync',
    tagline: 'Files on an SFTP or partner server',
    description: 'Flat files on an SFTP server, often from partners or legacy systems. Auto Loader reads SFTP incrementally; ADF copies with a self-hosted IR for private servers; or the server pushes files into ADLS.',
    useCases: ['Partner and supplier file feeds', 'Legacy batch extracts'],
    limitations: ['On-premises servers need a private route for any pull method'],
    bestPractices: ['Ingest incrementally; never reprocess the whole folder', 'Agree file naming and schemas with the sender'],
    learn: {
      what: 'A classic file-exchange server.',
      why: 'File feeds remain common between companies.',
      whenToUse: ['Auto Loader SFTP for reachable servers', 'Push to ADLS for servers inside the datacentre'],
      whenNotToUse: ['Polling large folders without incremental state'],
      alternatives: [{ name: 'Azure Data Factory', note: 'SFTP connector with a self-hosted IR.' }],
      tradeoffs: ['Pull keeps control on the platform side; push avoids inbound firewall changes'],
      securityImpact: 'Use key-based auth stored in a Unity Catalog connection or Key Vault.',
      integrations: ['Auto Loader', 'Azure Data Factory', 'ADLS Gen2'],
    },
  }),
  source({
    type: 'source-rest-api',
    name: 'REST API',
    shortName: 'REST API',
    icon: 'Webhook',
    tagline: 'Any system with an HTTP API',
    description: 'A system without a managed connector that exposes a REST API. Custom code in a Lakeflow job, serverless notebook or Azure Function calls it; ADF has a generic REST connector.',
    useCases: ['Niche SaaS tools', 'Internal services and partner APIs'],
    limitations: ['You own paging, retries, rate limits and schema changes'],
    bestPractices: ['Land raw responses before parsing', 'Keep watermark state in a table, not in code'],
    learn: {
      what: 'The traditional fallback for any source.',
      why: 'Not every source has a managed connector; custom code fills the gap.',
      whenToUse: ['No managed connector exists'],
      whenNotToUse: ['A Lakeflow Connect connector already covers the source'],
      alternatives: [{ name: 'Azure Data Factory', note: 'REST connector with pagination rules, no code.' }],
      tradeoffs: ['Full control versus code you maintain'],
      securityImpact: 'Keep tokens in Key Vault or a Databricks secret scope; never in notebooks.',
      integrations: ['Lakeflow Jobs', 'Azure Functions', 'Azure Data Factory', 'Key Vault'],
    },
  }),
];
