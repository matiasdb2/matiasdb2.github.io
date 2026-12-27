/**
 * Source systems and the ways Azure Databricks can ingest from them.
 *
 * Shared by the Sources components (data/components/sources.ts), the Lakeflow Connect and
 * Lakehouse Federation properties on ingestion/compute nodes, and the `sources` rule.
 *
 * Release labels are only given where the Azure Databricks documentation shows a banner
 * (checked December 2026). Connector availability changes often; the UI says so.
 */
import type { PropertyValues, SelectOption } from '../types';
import { tr } from '../i18n/site';

export type IngestionMethod = 'lakeflow-connect' | 'federation' | 'adf' | 'custom-code' | 'file-export' | 'auto-loader' | 'sap-bdc';

export interface IngestionMethodInfo {
  label: string;
  hint: string;
  /** Component types that implement the method; a source must have a data edge to one of them. */
  targets: string[];
  /** The platform opens the connection to the source, so on-premises sources need a private route. */
  inbound: boolean;
}

export const INGESTION_METHODS: Record<IngestionMethod, IngestionMethodInfo> = {
  'lakeflow-connect': {
    label: tr('Lakeflow Connect (managed connector)'),
    hint: tr('Databricks-managed, incremental, lands in Unity Catalog'),
    targets: ['lakeflow-connect'],
    inbound: true,
  },
  federation: {
    label: tr('Lakehouse Federation (query in place)'),
    hint: tr('No copy: a foreign catalog queries the source'),
    targets: ['dbsql-warehouse', 'databricks-compute'],
    inbound: true,
  },
  adf: {
    label: tr('Azure Data Factory copy'),
    hint: tr('Copy activity; self-hosted IR for private sources'),
    targets: ['adf'],
    inbound: true,
  },
  'custom-code': {
    label: tr('Custom code (REST API / JDBC)'),
    hint: tr('Your own notebook, job or function calls the API'),
    targets: ['azure-functions', 'serverless-compute', 'databricks-compute', 'lakeflow-pipelines'],
    inbound: true,
  },
  'file-export': {
    label: tr('Source exports files to ADLS'),
    hint: tr('The source pushes extracts; Auto Loader picks them up'),
    targets: ['adls', 'auto-loader'],
    inbound: false,
  },
  'auto-loader': {
    label: tr('Auto Loader SFTP connector'),
    hint: tr('Incremental file ingestion straight from the SFTP server'),
    targets: ['auto-loader'],
    inbound: true,
  },
  'sap-bdc': {
    label: tr('SAP BDC connector (zero-copy share)'),
    hint: tr('SAP Business Data Cloud data products shared into Unity Catalog'),
    targets: ['delta-lake'],
    inbound: false,
  },
};

export interface LakeflowConnector {
  value: string;
  label: string;
  /** Release banner on the connector's documentation page; absent when the page shows none. */
  status?: 'Beta' | 'Public Preview';
  /** Database connector: needs a network route to the database. */
  database?: boolean;
  /** Runs an always-on ingestion gateway on classic compute (Oracle's integrated CDC does not). */
  gateway?: boolean;
}

export const LAKEFLOW_CONNECTORS: LakeflowConnector[] = [
  { value: 'sqlserver', label: tr('SQL Server (CDC / change tracking)'), database: true, gateway: true },
  { value: 'oracle', label: tr('Oracle (CDC)'), status: 'Beta', database: true },
  { value: 'postgresql', label: tr('PostgreSQL (CDC)'), status: 'Public Preview', database: true, gateway: true },
  { value: 'mysql', label: tr('MySQL (CDC)'), database: true, gateway: true },
  { value: 'salesforce', label: tr('Salesforce') },
  { value: 'dynamics365', label: tr('Dynamics 365') },
  { value: 'workday', label: tr('Workday reports') },
  { value: 'servicenow', label: tr('ServiceNow') },
  { value: 'netsuite', label: tr('NetSuite') },
  { value: 'hubspot', label: tr('HubSpot') },
  { value: 'ga4', label: tr('Google Analytics 4') },
  { value: 'sharepoint', label: tr('SharePoint (files and lists)') },
  { value: 'onedrive', label: tr('OneDrive'), status: 'Beta' },
  { value: 'googledrive', label: tr('Google Drive') },
];

export const DATABASE_CONNECTORS = LAKEFLOW_CONNECTORS.filter((c) => c.database).map((c) => c.value);
export const GATEWAY_CONNECTORS = LAKEFLOW_CONNECTORS.filter((c) => c.gateway).map((c) => c.value);

export const LAKEFLOW_CONNECTOR_OPTIONS: SelectOption[] = LAKEFLOW_CONNECTORS.map((c) => ({ value: c.value, label: c.label, hint: c.status }));

export const FEDERATION_SOURCE_OPTIONS: SelectOption[] = [
  { value: 'none', label: tr('None') },
  { value: 'sqlserver', label: tr('SQL Server') },
  { value: 'postgresql', label: tr('PostgreSQL') },
  { value: 'mysql', label: tr('MySQL') },
  { value: 'oracle', label: tr('Oracle') },
  { value: 'snowflake', label: tr('Snowflake') },
  { value: 'teradata', label: tr('Teradata') },
  { value: 'synapse', label: tr('Azure Synapse') },
];

export function lakeflowConnector(value: unknown): LakeflowConnector | undefined {
  return LAKEFLOW_CONNECTORS.find((c) => c.value === value);
}

export type SourceLocation = 'onprem' | 'cloud' | 'saas';

export const LOCATION_OPTIONS: Record<SourceLocation, SelectOption> = {
  onprem: { value: 'onprem', label: tr('On-premises datacentre'), hint: tr('Behind the corporate firewall') },
  cloud: { value: 'cloud', label: tr('Cloud (Azure or other)'), hint: tr('Managed service or VM reachable over the internet or private endpoint') },
  saas: { value: 'saas', label: tr('SaaS (vendor-hosted)'), hint: tr('Reached through the vendor API') },
};

/**
 * How the platform authenticates to a source. `entra` and `none` need no stored secret;
 * the others put secret material (password, key, client secret) somewhere that must be
 * protected and rotated.
 */
export type SourceAuth = 'entra' | 'oauth' | 'password' | 'api-key' | 'key-pair' | 'none' | 'unknown';

export const SOURCE_AUTH_OPTIONS: Record<SourceAuth, SelectOption> = {
  entra: { value: 'entra', label: tr('Microsoft Entra ID (managed identity or federated credential)'), hint: tr('No stored secret') },
  oauth: { value: 'oauth', label: tr('OAuth app (client secret or refresh token)'), hint: tr('Stored secret') },
  password: { value: 'password', label: tr('User name and password'), hint: tr('Stored secret') },
  'api-key': { value: 'api-key', label: tr('API key or access token'), hint: tr('Stored secret') },
  'key-pair': { value: 'key-pair', label: tr('Key pair or certificate'), hint: tr('Stored private key') },
  none: { value: 'none', label: tr('No credential (public data, or the source pushes files out)'), hint: tr('No stored secret') },
  unknown: { value: 'unknown', label: tr('Not decided yet'), hint: tr('Shown as a decision to make') },
};

/** Authentication types that leave secret material to store. */
export const SECRET_BEARING_AUTH: SourceAuth[] = ['oauth', 'password', 'api-key', 'key-pair'];

/**
 * Methods whose credentials live in Unity Catalog rather than in code or a pipeline
 * definition: a connection (Lakeflow Connect, federation) or a Delta Sharing share
 * (SAP Business Data Cloud).
 */
export const UC_CONNECTION_METHODS: IngestionMethod[] = ['lakeflow-connect', 'federation', 'sap-bdc'];

/** How a source maps onto connectors; keyed by component type. */
export interface SourceSpec {
  locations: SourceLocation[];
  /** Authentication options, the typical one first (the default). `unknown` is always added. */
  auth: SourceAuth[];
  /** Supported methods, most recommended first (the first is the default). */
  methods: IngestionMethod[];
  /** Lakeflow Connect connector value for this source (may depend on its properties). */
  connector?: (p: PropertyValues) => string;
  /** Lakehouse Federation source value for this source. */
  federation?: (p: PropertyValues) => string;
}

const fixed = (v: string) => () => v;
const fromProp = (key: string) => (p: PropertyValues) => String(p[key]);

export const SOURCE_SPECS: Record<string, SourceSpec> = {
  'source-sqlserver': { locations: ['onprem', 'cloud'], auth: ['password', 'entra'], methods: ['lakeflow-connect', 'federation', 'adf', 'custom-code', 'file-export'], connector: fixed('sqlserver'), federation: fixed('sqlserver') },
  'source-oracle': { locations: ['onprem', 'cloud'], auth: ['password', 'key-pair'], methods: ['adf', 'lakeflow-connect', 'federation', 'custom-code', 'file-export'], connector: fixed('oracle'), federation: fixed('oracle') },
  'source-postgres-mysql': { locations: ['onprem', 'cloud'], auth: ['password', 'entra'], methods: ['lakeflow-connect', 'federation', 'adf', 'custom-code'], connector: fromProp('engine'), federation: fromProp('engine') },
  'source-sap': { locations: ['onprem', 'cloud'], auth: ['password', 'key-pair'], methods: ['sap-bdc', 'adf', 'file-export'] },
  'source-snowflake': { locations: ['cloud'], auth: ['key-pair', 'oauth', 'password'], methods: ['federation', 'adf', 'file-export'], federation: fixed('snowflake') },
  'source-salesforce': { locations: ['saas'], auth: ['oauth'], methods: ['lakeflow-connect', 'adf', 'custom-code'], connector: fixed('salesforce') },
  'source-dynamics': { locations: ['saas'], auth: ['entra', 'oauth'], methods: ['lakeflow-connect', 'adf', 'file-export'], connector: fixed('dynamics365') },
  'source-saas-app': { locations: ['saas'], auth: ['oauth', 'api-key', 'password'], methods: ['lakeflow-connect', 'adf', 'custom-code'], connector: fromProp('app') },
  'source-sharepoint': { locations: ['saas'], auth: ['entra', 'oauth'], methods: ['lakeflow-connect', 'adf', 'custom-code'], connector: fromProp('library') },
  'source-google-drive': { locations: ['saas'], auth: ['oauth', 'key-pair'], methods: ['lakeflow-connect', 'custom-code'], connector: fixed('googledrive') },
  'source-sftp': { locations: ['onprem', 'cloud'], auth: ['key-pair', 'password', 'none'], methods: ['auto-loader', 'adf', 'file-export'] },
  'source-rest-api': { locations: ['saas', 'cloud', 'onprem'], auth: ['api-key', 'oauth', 'entra', 'none'], methods: ['custom-code', 'adf'] },
};
