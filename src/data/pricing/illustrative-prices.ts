/**
 * ILLUSTRATIVE unit prices, in USD.
 *
 * These numbers are rounded approximations of public pay-as-you-go list prices for a
 * typical US region. They are NOT quotes, they ignore discounts (reservations, savings
 * plans, Databricks commit contracts, EA pricing) and they drift over time.
 * Their purpose is to make the *relative* cost impact of architectural decisions visible.
 *
 * To adjust a price, edit it here (affects everyone) or override it per architecture
 * from the Studio's "Assumptions" panel (stored in architecture.assumptions.priceOverrides).
 *
 * Calculation logic lives in src/engine/cost-calculator.ts and only reads from this table.
 */

export interface UnitPrice {
  value: number;
  unit: string;
  label: string;
  /** Group used to organise the assumptions panel. */
  group:
    | 'Databricks'
    | 'Virtual machines'
    | 'Storage'
    | 'Integration'
    | 'Streaming'
    | 'Databases'
    | 'Security & operations'
    | 'Networking'
    | 'DevOps'
    | 'Analytics'
    | 'AI';
  /** ISO date the value was last checked against the public price page. Absent = not yet checked. */
  verified?: string;
}

export type PriceGroup = UnitPrice['group'];

/**
 * Where each price family comes from: the public pay-as-you-go pages to check a value against.
 * Values are rounded and approximate; a `verified` date on a price records when it was compared.
 */
export const PRICE_SOURCES: Record<PriceGroup, { label: string; url: string }[]> = {
  Databricks: [{ label: 'Azure Databricks pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/databricks/' }],
  'Virtual machines': [{ label: 'Linux virtual machines pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/virtual-machines/linux/' }],
  Storage: [{ label: 'Azure Data Lake Storage pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/storage/data-lake/' }],
  Integration: [
    { label: 'Data Factory pipeline pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/data-factory/data-pipeline/' },
    { label: 'Azure Functions pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/functions/' },
  ],
  Streaming: [
    { label: 'Event Hubs pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/event-hubs/' },
    { label: 'IoT Hub pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/iot-hub/' },
  ],
  Databases: [
    { label: 'Azure SQL Database pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/azure-sql-database/single/' },
    { label: 'Azure Cosmos DB pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/cosmos-db/' },
  ],
  'Security & operations': [
    { label: 'Key Vault pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/key-vault/' },
    { label: 'Azure Monitor pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/monitor/' },
    { label: 'Microsoft Purview pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/purview/' },
  ],
  Networking: [
    { label: 'Private Link pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/private-link/' },
    { label: 'Azure Firewall pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/azure-firewall/' },
    { label: 'VPN Gateway pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/vpn-gateway/' },
    { label: 'ExpressRoute pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/expressroute/' },
  ],
  DevOps: [{ label: 'Azure DevOps pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/devops/azure-devops-services/' }],
  Analytics: [{ label: 'Power BI pricing', url: 'https://www.microsoft.com/en-us/power-platform/products/power-bi/pricing' }],
  AI: [
    { label: 'Azure OpenAI pricing', url: 'https://azure.microsoft.com/en-us/pricing/details/cognitive-services/openai-service/' },
    { label: 'Azure Databricks pricing (Model Serving, Vector Search, AI Functions)', url: 'https://azure.microsoft.com/en-us/pricing/details/databricks/' },
  ],
};

export const ILLUSTRATIVE_PRICES = {
  // ── Databricks DBU rates (Premium tier) ──────────────────────────────────
  'dbu.jobs': { value: 0.3, unit: 'per DBU', label: 'Jobs compute (classic)', group: 'Databricks' },
  'dbu.allPurpose': { value: 0.55, unit: 'per DBU', label: 'All-purpose compute (classic)', group: 'Databricks' },
  'dbu.serverlessJobs': { value: 0.45, unit: 'per DBU', label: 'Serverless jobs & notebooks (VM included)', group: 'Databricks' },
  'dbu.pipelines.core': { value: 0.3, unit: 'per DBU', label: 'Declarative pipelines — Core (classic)', group: 'Databricks' },
  'dbu.pipelines.pro': { value: 0.38, unit: 'per DBU', label: 'Declarative pipelines — Pro (classic)', group: 'Databricks' },
  'dbu.pipelines.advanced': { value: 0.54, unit: 'per DBU', label: 'Declarative pipelines — Advanced (classic)', group: 'Databricks' },
  'dbu.pipelines.serverless': { value: 0.45, unit: 'per DBU', label: 'Declarative pipelines — serverless (VM included)', group: 'Databricks' },
  'dbu.sql.serverless': { value: 0.7, unit: 'per DBU', label: 'SQL warehouse — serverless (VM included)', group: 'Databricks' },
  'dbu.sql.pro': { value: 0.55, unit: 'per DBU', label: 'SQL warehouse — Pro', group: 'Databricks' },
  'dbu.sql.classic': { value: 0.22, unit: 'per DBU', label: 'SQL warehouse — Classic', group: 'Databricks' },
  'serverless.standardModeFactor': { value: 0.75, unit: '× DBU', label: 'Serverless standard (cost-optimised) mode consumption', group: 'Databricks' },
  'sql.vmPerDbu': { value: 0.2, unit: 'per DBU-hour', label: 'VM cost for Pro/Classic warehouses (approx.)', group: 'Databricks' },
  'photon.dbuMultiplier': { value: 2, unit: '× DBU', label: 'Photon DBU consumption multiplier', group: 'Databricks' },
  'serving.cpu.small': { value: 0.3, unit: 'per endpoint-hour', label: 'Model Serving — CPU small', group: 'AI' },
  'serving.cpu.medium': { value: 1.2, unit: 'per endpoint-hour', label: 'Model Serving — CPU medium', group: 'AI' },
  'serving.gpu.small': { value: 3.8, unit: 'per endpoint-hour', label: 'Model Serving — GPU small', group: 'AI' },
  'serving.gpu.medium': { value: 12, unit: 'per endpoint-hour', label: 'Model Serving — GPU medium', group: 'AI' },
  'vectorSearch.unit': { value: 0.28, unit: 'per unit-hour', label: 'Vector Search endpoint unit', group: 'AI' },

  // ── Virtual machines for classic Databricks compute (per node-hour) ──────
  'vm.D4ds_v5': { value: 0.23, unit: 'per node-hour', label: 'Standard_D4ds_v5 (4 vCPU, 16 GiB)', group: 'Virtual machines' },
  'vm.D8ds_v5': { value: 0.45, unit: 'per node-hour', label: 'Standard_D8ds_v5 (8 vCPU, 32 GiB)', group: 'Virtual machines' },
  'vm.D16ds_v5': { value: 0.9, unit: 'per node-hour', label: 'Standard_D16ds_v5 (16 vCPU, 64 GiB)', group: 'Virtual machines' },
  'vm.E8ds_v5': { value: 0.58, unit: 'per node-hour', label: 'Standard_E8ds_v5 (8 vCPU, 64 GiB)', group: 'Virtual machines' },
  'dbuPerHour.D4ds_v5': { value: 1, unit: 'DBU per node-hour', label: 'DBU rate — D4ds_v5', group: 'Virtual machines' },
  'dbuPerHour.D8ds_v5': { value: 2, unit: 'DBU per node-hour', label: 'DBU rate — D8ds_v5', group: 'Virtual machines' },
  'dbuPerHour.D16ds_v5': { value: 4, unit: 'DBU per node-hour', label: 'DBU rate — D16ds_v5', group: 'Virtual machines' },
  'dbuPerHour.E8ds_v5': { value: 2.25, unit: 'DBU per node-hour', label: 'DBU rate — E8ds_v5', group: 'Virtual machines' },
  'spot.discount': { value: 0.6, unit: 'fraction', label: 'Spot VM discount on worker nodes', group: 'Virtual machines' },
  'shir.vmMonthly': { value: 140, unit: 'per node-month', label: 'Self-hosted IR VM (4 vCPU)', group: 'Integration' },

  // ── Storage ──────────────────────────────────────────────────────────────
  'adls.hot': { value: 0.021, unit: 'per GB-month', label: 'ADLS Gen2 Hot (LRS)', group: 'Storage' },
  'adls.cool': { value: 0.0115, unit: 'per GB-month', label: 'ADLS Gen2 Cool (LRS)', group: 'Storage' },
  'adls.cold': { value: 0.0045, unit: 'per GB-month', label: 'ADLS Gen2 Cold (LRS)', group: 'Storage' },
  'adls.txPerMillion': { value: 2.9, unit: 'per million operations', label: 'ADLS operations (blended read/write)', group: 'Storage' },
  'adls.redundancy.ZRS': { value: 1.25, unit: '× LRS', label: 'ZRS multiplier', group: 'Storage' },
  'adls.redundancy.GRS': { value: 2, unit: '× LRS', label: 'GRS multiplier', group: 'Storage' },
  'adls.redundancy.RA-GRS': { value: 2.5, unit: '× LRS', label: 'RA-GRS multiplier', group: 'Storage' },
  'adls.lifecycle.hotShare': { value: 0.2, unit: 'fraction', label: 'Share kept in Hot with lifecycle rules', group: 'Storage' },
  'adls.lifecycle.coolShare': { value: 0.3, unit: 'fraction', label: 'Share tiered to Cool with lifecycle rules', group: 'Storage' },

  // ── Integration ──────────────────────────────────────────────────────────
  'adf.activityRuns': { value: 1, unit: 'per 1,000 activity runs', label: 'ADF orchestration (Azure IR)', group: 'Integration' },
  'adf.activityRunsShir': { value: 1.5, unit: 'per 1,000 activity runs', label: 'ADF orchestration (self-hosted IR)', group: 'Integration' },
  'adf.diuHour': { value: 0.25, unit: 'per DIU-hour', label: 'ADF data movement (Azure IR)', group: 'Integration' },
  'adf.shirHour': { value: 0.1, unit: 'per hour', label: 'ADF data movement (self-hosted IR)', group: 'Integration' },
  'adf.gbPerDiuHour': { value: 50, unit: 'GB per DIU-hour', label: 'Assumed copy throughput', group: 'Integration' },
  'functions.perMillion': { value: 0.2, unit: 'per million executions', label: 'Functions executions (Consumption)', group: 'Integration' },
  'functions.gbSecond': { value: 0.000016, unit: 'per GB-second', label: 'Functions execution time (Consumption)', group: 'Integration' },
  'functions.premiumInstance': { value: 155, unit: 'per instance-month', label: 'Functions Premium EP1 instance', group: 'Integration' },
  'lakeflowConnect.gatewayMonthly': { value: 385, unit: 'per gateway-month', label: 'Ingestion gateway (small classic cluster, 24/7)', group: 'Integration' },

  // ── Streaming ────────────────────────────────────────────────────────────
  'eventhubs.standard.tuHour': { value: 0.03, unit: 'per TU-hour', label: 'Event Hubs Standard throughput unit', group: 'Streaming' },
  'eventhubs.premium.puHour': { value: 1.23, unit: 'per PU-hour', label: 'Event Hubs Premium processing unit', group: 'Streaming' },
  'eventhubs.dedicated.cuHour': { value: 6.85, unit: 'per CU-hour', label: 'Event Hubs Dedicated capacity unit', group: 'Streaming' },
  'eventhubs.ingressPerMillion': { value: 0.028, unit: 'per million events', label: 'Event Hubs Standard ingress', group: 'Streaming' },
  'eventhubs.captureTuHour': { value: 0.1, unit: 'per TU-hour', label: 'Event Hubs Capture (Standard)', group: 'Streaming' },
  'iothub.S1': { value: 25, unit: 'per unit-month', label: 'IoT Hub S1 (400k msgs/day)', group: 'Streaming' },
  'iothub.S2': { value: 250, unit: 'per unit-month', label: 'IoT Hub S2 (6M msgs/day)', group: 'Streaming' },
  'iothub.S3': { value: 2500, unit: 'per unit-month', label: 'IoT Hub S3 (300M msgs/day)', group: 'Streaming' },

  // ── Databases ────────────────────────────────────────────────────────────
  'sqldb.gp.vcore': { value: 185, unit: 'per vCore-month', label: 'Azure SQL DB General Purpose', group: 'Databases' },
  'sqldb.bc.vcore': { value: 500, unit: 'per vCore-month', label: 'Azure SQL DB Business Critical', group: 'Databases' },
  'sqldb.hs.vcore': { value: 200, unit: 'per vCore-month', label: 'Azure SQL DB Hyperscale', group: 'Databases' },
  'sqldb.serverless.vcoreHour': { value: 0.52, unit: 'per vCore-hour', label: 'Azure SQL DB serverless', group: 'Databases' },
  'sqldb.storageGB': { value: 0.12, unit: 'per GB-month', label: 'Azure SQL storage', group: 'Databases' },
  'sqlmi.gp.vcore': { value: 180, unit: 'per vCore-month', label: 'SQL Managed Instance General Purpose', group: 'Databases' },
  'sqlmi.bc.vcore': { value: 490, unit: 'per vCore-month', label: 'SQL Managed Instance Business Critical', group: 'Databases' },
  'cosmos.per100RU': { value: 5.84, unit: 'per 100 RU/s-month', label: 'Cosmos DB provisioned throughput', group: 'Databases' },
  'cosmos.autoscaleFactor': { value: 1.5, unit: '× provisioned', label: 'Cosmos DB autoscale premium', group: 'Databases' },
  'cosmos.serverlessPerMillionRU': { value: 0.25, unit: 'per million RU', label: 'Cosmos DB serverless', group: 'Databases' },
  'cosmos.storageGB': { value: 0.25, unit: 'per GB-month', label: 'Cosmos DB storage', group: 'Databases' },

  // ── Security & operations ────────────────────────────────────────────────
  'keyvault.per10kOps': { value: 0.03, unit: 'per 10,000 operations', label: 'Key Vault operations', group: 'Security & operations' },
  'keyvault.hsmKey': { value: 1, unit: 'per key-month', label: 'Key Vault Premium HSM key', group: 'Security & operations' },
  'privatelink.endpointHour': { value: 0.01, unit: 'per endpoint-hour', label: 'Private endpoint', group: 'Networking' },
  'privatelink.perGB': { value: 0.01, unit: 'per GB processed', label: 'Private endpoint data processing', group: 'Networking' },
  'network.vpnGatewayHour': { value: 0.19, unit: 'per gateway-hour', label: 'VPN gateway (VpnGw1)', group: 'Networking' },
  'network.expressRouteGatewayHour': { value: 0.42, unit: 'per gateway-hour', label: 'ExpressRoute gateway (ErGw1AZ)', group: 'Networking' },
  'network.expressRouteCircuitMonth': { value: 436, unit: 'per circuit-month', label: 'ExpressRoute circuit (1 Gbps, metered)', group: 'Networking' },
  'network.vpnGatewayHour.VpnGw2': { value: 0.49, unit: 'per gateway-hour', label: 'VPN gateway (VpnGw2)', group: 'Networking' },
  'network.vpnGatewayHour.VpnGw3': { value: 1.25, unit: 'per gateway-hour', label: 'VPN gateway (VpnGw3)', group: 'Networking' },
  'network.expressRouteGatewayHour.ErGw2AZ': { value: 1.0, unit: 'per gateway-hour', label: 'ExpressRoute gateway (ErGw2AZ)', group: 'Networking' },
  'network.expressRouteGatewayHour.ErGw3AZ': { value: 1.87, unit: 'per gateway-hour', label: 'ExpressRoute gateway (ErGw3AZ)', group: 'Networking' },
  'network.peeringPerGB': { value: 0.01, unit: 'per GB, each direction', label: 'VNet peering (same region)', group: 'Networking' },
  'network.firewallHour.basic': { value: 0.395, unit: 'per deployment-hour', label: 'Azure Firewall Basic', group: 'Networking' },
  'network.firewallHour.standard': { value: 1.25, unit: 'per deployment-hour', label: 'Azure Firewall Standard', group: 'Networking' },
  'network.firewallHour.premium': { value: 1.75, unit: 'per deployment-hour', label: 'Azure Firewall Premium', group: 'Networking' },
  'network.firewallPerGB.basic': { value: 0.065, unit: 'per GB processed', label: 'Azure Firewall Basic data processing', group: 'Networking' },
  'network.firewallPerGB': { value: 0.016, unit: 'per GB processed', label: 'Azure Firewall Standard/Premium data processing', group: 'Networking' },
  'network.natGatewayHour': { value: 0.045, unit: 'per gateway-hour', label: 'NAT gateway', group: 'Networking' },
  'network.natPerGB': { value: 0.045, unit: 'per GB processed', label: 'NAT gateway data processing', group: 'Networking' },
  'network.publicIpHour': { value: 0.005, unit: 'per IP-hour', label: 'Standard public IP address', group: 'Networking' },
  'network.dnsResolverEndpointHour': { value: 0.25, unit: 'per endpoint-hour', label: 'DNS Private Resolver endpoint', group: 'Networking' },
  'network.bastionHour.basic': { value: 0.19, unit: 'per hour', label: 'Azure Bastion Basic', group: 'Networking' },
  'network.bastionHour.standard': { value: 0.29, unit: 'per hour', label: 'Azure Bastion Standard', group: 'Networking' },
  'monitor.ingestGB': { value: 2.3, unit: 'per GB ingested', label: 'Log Analytics ingestion', group: 'Security & operations' },
  'monitor.retentionGB': { value: 0.1, unit: 'per GB-month', label: 'Log retention beyond 31 days', group: 'Security & operations' },
  'monitor.alertRule': { value: 1.5, unit: 'per rule-month', label: 'Log search alert rule', group: 'Security & operations' },
  'purview.capacityUnitHour': { value: 0.41, unit: 'per capacity-unit-hour', label: 'Purview Data Map capacity unit', group: 'Security & operations' },
  'purview.scanVcoreHour': { value: 0.63, unit: 'per vCore-hour', label: 'Purview scanning', group: 'Security & operations' },

  // ── DevOps ───────────────────────────────────────────────────────────────
  'devops.basicUser': { value: 6, unit: 'per user-month (first 5 free)', label: 'Azure DevOps Basic user', group: 'DevOps' },
  'devops.hostedParallelJob': { value: 40, unit: 'per job-month (1 free)', label: 'Microsoft-hosted parallel job', group: 'DevOps' },
  'devops.selfHostedParallelJob': { value: 15, unit: 'per job-month (1 free)', label: 'Self-hosted parallel job', group: 'DevOps' },

  // ── Analytics ────────────────────────────────────────────────────────────
  'powerbi.pro': { value: 14, unit: 'per user-month', label: 'Power BI Pro', group: 'Analytics' },
  'powerbi.ppu': { value: 24, unit: 'per user-month', label: 'Power BI Premium Per User', group: 'Analytics' },
  'fabric.cuHour': { value: 0.18, unit: 'per CU-hour', label: 'Fabric capacity (pay-as-you-go)', group: 'Analytics' },

  // ── AI ───────────────────────────────────────────────────────────────────
  'aoai.large.input': { value: 2, unit: 'per 1M input tokens', label: 'Azure OpenAI large model — input', group: 'AI' },
  'aoai.large.output': { value: 8, unit: 'per 1M output tokens', label: 'Azure OpenAI large model — output', group: 'AI' },
  'aoai.mini.input': { value: 0.4, unit: 'per 1M input tokens', label: 'Azure OpenAI mini model — input', group: 'AI' },
  'aoai.mini.output': { value: 1.6, unit: 'per 1M output tokens', label: 'Azure OpenAI mini model — output', group: 'AI' },
  'aoai.embedding.input': { value: 0.02, unit: 'per 1M tokens', label: 'Azure OpenAI embeddings', group: 'AI' },
  'fmapi.frontier.input': { value: 3, unit: 'per 1M input tokens', label: 'Foundation Model API, frontier model — input', group: 'AI' },
  'fmapi.frontier.output': { value: 15, unit: 'per 1M output tokens', label: 'Foundation Model API, frontier model — output', group: 'AI' },
  'fmapi.open-large.input': { value: 0.5, unit: 'per 1M input tokens', label: 'Foundation Model API, large open model — input', group: 'AI' },
  'fmapi.open-large.output': { value: 1.5, unit: 'per 1M output tokens', label: 'Foundation Model API, large open model — output', group: 'AI' },
  'fmapi.small.input': { value: 0.15, unit: 'per 1M input tokens', label: 'Foundation Model API, small model — input', group: 'AI' },
  'fmapi.small.output': { value: 0.6, unit: 'per 1M output tokens', label: 'Foundation Model API, small model — output', group: 'AI' },
  'fmapi.embedding.input': { value: 0.1, unit: 'per 1M tokens', label: 'Foundation Model API, embedding model', group: 'AI' },
  'dbu.apps': { value: 0.75, unit: 'per DBU', label: 'Databricks Apps (all-purpose serverless)', group: 'Databricks', verified: '2026-12-21' },
  'aiFunctions.light': { verified: '2026-12-21', value: 0.3, unit: 'per 1,000 rows', label: 'AI Functions: classify, sentiment, decide (short text)', group: 'AI' },
  'aiFunctions.extract': { verified: '2026-12-21', value: 3, unit: 'per 1,000 rows', label: 'AI Functions: extract fields', group: 'AI' },
  'aiFunctions.parse': { verified: '2026-12-21', value: 1.5, unit: 'per 1,000 pages', label: 'AI Functions: parse documents', group: 'AI' },
} as const satisfies Record<string, UnitPrice>;

export type PriceKey = keyof typeof ILLUSTRATIVE_PRICES;

export const PRICING_DISCLAIMER =
  'Illustrative estimates only — rounded pay-as-you-go list prices for a typical US region, ' +
  'without reservations, savings plans or negotiated discounts. Not an official Azure or Databricks quote.';
