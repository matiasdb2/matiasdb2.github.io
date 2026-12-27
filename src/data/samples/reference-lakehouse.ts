import type { Annotation, Architecture, PropertyValues } from '../../types';
import { createArchitecture } from '../../engine/architecture';
import { requireComponent } from '../components';
import { resolveProps } from '../../engine/conditions';
import { tr } from '../../i18n/site';

/**
 * Reference design: an industry retail and supply-chain lakehouse. It shows every part of
 * the Studio together: several source systems with different ingestion methods (Data
 * Factory, Lakeflow Connect over ExpressRoute, SAP BDC sharing, event streaming), a
 * medallion lakehouse, BI and AI serving, governance, monitoring, CI/CD, Terraform, a private
 * hub-and-spoke network (nothing exposed to the internet), and zones and labels for what the
 * catalogue cannot express.
 * Used by the landing page and `/studio?sample=reference`. Not used to auto-solve scenarios.
 */
export function referenceLakehouse(): Architecture {
  const arch = createArchitecture({ mode: 'free', name: tr('Industry retail & supply-chain lakehouse') });
  const n = (id: string, type: string, x: number, y: number, props: PropertyValues = {}, label?: string) => ({
    id, type, position: { x, y }, props: resolveProps(requireComponent(type), props), ...(label ? { label } : {}),
  });
  // Grid: columns of 280 (sources · ingestion · landing · processing · tables · serving ×2), rows of 140.
  const C = [0, 280, 540, 820, 1080, 1380, 1640];
  const R = (r: number) => r * 140;
  arch.nodes = [
    // Sources
    n('sp', 'source-sharepoint', C[0], R(0), { method: 'adf' }, tr('SharePoint · planning Excel')),
    n('erp', 'source-sqlserver', C[0], R(1), { method: 'lakeflow-connect', location: 'onprem' }, tr('Store ERP (SQL Server)')),
    n('crm', 'source-salesforce', C[0], R(2), { method: 'lakeflow-connect' }, 'Salesforce CRM'),
    n('sap', 'source-sap', C[0], R(4), { method: 'sap-bdc', location: 'cloud' }, 'SAP S/4HANA'),
    // Ingestion & landing
    n('adf', 'adf', C[1], R(0), { pipelines: 5, runsPerDay: 1, activitiesPerRun: 6, dataMovementGBPerDay: 2 }, 'industry-adf'),
    n('lfc-erp', 'lakeflow-connect', C[1], R(1), { connector: 'sqlserver', hybridNetwork: true, tables: 120 }, 'ERP CDC'),
    n('lfc-crm', 'lakeflow-connect', C[1], R(2), { connector: 'salesforce', tables: 25, pipelineDbuPerHour: 2, hoursPerDay: 1 }, tr('CRM sync')),
    n('eh', 'event-hubs', C[1], R(3), { throughputUnits: 4, eventsPerSecond: 3000, autoInflate: true, retentionDays: 3 }, tr('POS events')),
    n('adls', 'adls', C[2], R(1), { capacityTB: 80, retentionYears: 7, lifecyclePolicy: true, transactionsMillions: 300, directAccess: 'uc-only' }, 'industry-lake'),
    n('stream', 'structured-streaming', C[2], R(3), { latencySeconds: 30 }, tr('POS stream')),
    // Lakehouse
    n('jobs', 'lakeflow-jobs', C[3], R(-1), { jobs: 4 }, tr('medallion jobs')),
    n('ws', 'databricks-workspace', C[4], R(-1), { vnetInjection: true, onPremConnectivity: 'expressroute', publicNetworkAccess: 'disabled' }, 'industry-dbw'),
    n('etl', 'serverless-compute', C[3], R(0), { dbuPerHour: 16, hoursPerDay: 3 }, 'brz → slv → gld'),
    n('dlt', 'lakeflow-pipelines', C[3], R(1), { expectations: true }, tr('CDC to silver')),
    n('delta', 'delta-lake', C[4], R(1), { medallion: 'bronze-silver-gold', changeDataFeed: true, rawLayerAccess: 'restricted' }, 'medallion'),
    // Serving & AI
    n('dbsql', 'dbsql-warehouse', C[5], R(0), { size: 'S', maxClusters: 2, hoursPerDay: 3, daysPerMonth: 30 }, 'gold SQL'),
    n('pbi', 'power-bi', C[6], R(0), { licensing: 'pro', creators: 25, viewers: 300, connectionMode: 'import', gateway: true }, tr('Retail dashboards')),
    n('mlflow', 'mlflow', C[5], R(2), {}, tr('demand forecasting')),
    n('serving', 'model-serving', C[6], R(2), { scaleToZero: true }, tr('forecast API')),
    // Governance, security & monitoring
    n('entra', 'entra-id', C[0], R(6), { pim: false }),
    n('kv', 'key-vault', C[1], R(6)),
    n('mon', 'azure-monitor', C[2], R(6)),
    n('uc', 'unity-catalog', C[3], R(6), { rowFilters: true, columnMasks: true, dataQualityMonitoring: true }),
    // Network: hub with shared connectivity, spoke hosting the workspace and private endpoints
    n('hub', 'vnet', C[0], R(8), { role: 'hub', subnets: 5, peeringTB: 0 }, 'hub-vnet'),
    n('er', 'expressroute-gateway', C[1], R(8), { circuit: 'metered-1g' }, tr('ExpressRoute · stores & DC')),
    n('fw', 'azure-firewall', C[2], R(8), { sku: 'standard', dataProcessedTB: 5 }, tr('hub firewall')),
    n('dns', 'dns-private-resolver', C[3], R(8)),
    n('bastion', 'bastion', C[0], R(9)),
    n('spoke', 'vnet', C[4], R(8), { role: 'spoke', subnets: 4, peeringTB: 2 }, 'spoke-vnet · workspace'),
    n('pl', 'private-link', C[5], R(8), { endpoints: 8 }, 'private endpoints'),
    n('ncc', 'databricks-ncc', C[6], R(8), { privateEndpoints: 2, egressPolicy: 'restricted' }, 'serverless NCC'),
    // CI/CD & IaC
    n('repos', 'devops-repos', C[0], R(-3)),
    n('pipes', 'devops-pipelines', C[1], R(-3), { selfHostedParallelJobs: 1 }),
    n('dab', 'asset-bundles', C[2], R(-3), { targets: 3 }),
    n('tf', 'terraform', C[3], R(-3)),
  ];
  const links: [string, string][] = [
    ['sp', 'adf'], ['adf', 'adls'], ['erp', 'lfc-erp'], ['lfc-erp', 'adls'], ['crm', 'lfc-crm'], ['lfc-crm', 'adls'],
    ['eh', 'stream'], ['stream', 'adls'], ['sap', 'delta'],
    ['adls', 'etl'], ['adls', 'dlt'], ['jobs', 'etl'], ['ws', 'etl'], ['etl', 'delta'], ['dlt', 'delta'],
    ['delta', 'dbsql'], ['dbsql', 'pbi'], ['ws', 'dbsql'], ['delta', 'mlflow'], ['mlflow', 'serving'],
    ['uc', 'delta'], ['uc', 'dbsql'], ['uc', 'mlflow'], ['entra', 'uc'], ['kv', 'adf'], ['kv', 'etl'],
    ['pl', 'adls'], ['pl', 'ws'], ['adf', 'mon'], ['etl', 'mon'], ['dlt', 'mon'],
    ['repos', 'pipes'], ['pipes', 'dab'], ['pipes', 'tf'], ['dab', 'ws'], ['tf', 'uc'],
    ['hub', 'er'], ['hub', 'fw'], ['hub', 'dns'], ['hub', 'bastion'], ['spoke', 'ws'],
    ['er', 'ws'], ['fw', 'ws'], ['bastion', 'ws'], ['dns', 'pl'],
    ['pl', 'kv'], ['pl', 'eh'], ['ncc', 'adls'], ['ncc', 'ws'],
  ];
  arch.edges = links.map(([s, t], i) => ({ id: `ref-e${i}`, source: s, target: t }));
  arch.annotations = referenceAnnotations();
  arch.settings = { environments: ['dev', 'uat', 'prod'] };
  arch.profile = {
    ...arch.profile, residency: 'none', criticality: 'medium', regionalOutage: 'tolerate', production: true, streaming: true, onPremSources: true, sensitiveData: true, selfServiceBI: true,
    dataQuality: true, lineage: true, auditability: true, separationOfDuties: true, aiWorkloads: true,
    retentionYears: 7, requiredEnvironments: 3,
  };
  return arch;
}

function referenceAnnotations(): Annotation[] {
  const z = (id: string, x: number, y: number, width: number, height: number, color: Annotation['color'], text: string): Annotation => ({ id, kind: 'zone', position: { x, y }, width, height, color, text });
  const t = (id: string, x: number, y: number, width: number, height: number, color: Annotation['color'], text: string, size: Annotation['size'] = 'sm'): Annotation => ({ id, kind: 'text', position: { x, y }, width, height, color, text, size });
  return [
    t('t-title', -20, -560, 1500, 44, 'slate', tr('Industry · retail & supply-chain lakehouse: four sources, one governed medallion, BI and AI on top'), 'lg'),
    z('z-cicd', -20, -480, 1056, 200, 'yellow', tr('CI/CD & infrastructure as code')),
    t('t-cicd', 0, -340, 1016, 40, 'yellow', tr('Bundles deploy jobs and pipelines dev → uat → prod with approval gates · Terraform owns workspaces, catalogs, schemas and grants')),
    z('z-src', -20, -40, 236, 680, 'slate', tr('Sources')),
    t('t-pos', 0, 420, 196, 60, 'slate', tr('Store POS terminals → sales events')),
    z('z-ing', 260, -40, 516, 680, 'blue', tr('Ingestion & landing')),
    t('t-ing', 280, 490, 476, 50, 'blue', tr('Excel copied as-is to raw/ daily · ERP change data capture through the gateway over ExpressRoute · CRM synced hourly · POS events in 30 s')),
    z('z-lh', 800, -200, 516, 840, 'orange', tr('Lakehouse · medallion')),
    t('t-lh', 820, 300, 476, 80, 'orange', tr('Bronze → silver → gold Delta tables · expectations on silver · SAP data products shared in with zero copy · 7-year retention')),
    z('z-srv', 1360, -40, 516, 420, 'green', tr('Serving · BI & AI')),
    t('t-srv', 1380, 110, 476, 80, 'green', tr('Gold star schema (40 facts and dims) for Power BI · demand-forecast model served as an API')),
    z('z-gov', -20, 780, 1056, 200, 'purple', tr('Governance, security & monitoring')),
    t('t-gov', 0, 910, 1016, 50, 'purple', tr('Unity Catalog per environment with row filters and column masks · Entra ID groups · secrets in Key Vault · logs and alerts in Azure Monitor')),
    z('z-hub', -20, 1060, 1056, 300, 'pink', tr('Hub VNet · shared connectivity')),
    t('t-hub', 280, 1270, 736, 70, 'pink', tr('ExpressRoute to the stores and the datacentre · all spoke egress through Azure Firewall · on-prem DNS forwards privatelink.* zones to the resolver · admin access through Bastion')),
    z('z-spoke', 1060, 1060, 816, 300, 'slate', tr('Spoke VNet · one per environment, peered to the hub')),
    t('t-spoke', 1080, 1240, 776, 90, 'slate', tr('Workspace injected here with no public IPs · public access disabled on the workspace, ADLS, Key Vault and Event Hubs · serverless reaches ADLS through NCC private endpoints with restricted egress · Power BI through a VNet data gateway')),
  ];
}
