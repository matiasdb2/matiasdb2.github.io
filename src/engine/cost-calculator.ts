/**
 * Cost calculator: estimates an ILLUSTRATIVE monthly run-rate for an architecture.
 *
 * Unit prices come exclusively from src/data/pricing (optionally overridden per
 * architecture). This module only contains the formulas that turn component
 * properties into quantities.
 */
import type {
  Architecture,
  ComponentCategory,
  ComponentCost,
  CostAssumptions,
  CostFamily,
  CostLine,
  CostReport,
  PropertyValues,
} from '../types';
import { ILLUSTRATIVE_PRICES, type PriceKey } from '../data/pricing/illustrative-prices';
import { CATEGORY_ORDER } from '../data/components';
import { GATEWAY_CONNECTORS } from '../data/source-catalog';
import { getScenario } from '../data/scenarios';
import { ArchitectureGraph, type GraphNode } from './dependency-engine';
import { summarizeEnvironments } from './environments';
import { tr, tx } from '../i18n/site';

export type PriceFn = (key: PriceKey) => number;

export function makePriceFn(assumptions: Pick<CostAssumptions, 'priceOverrides'>): PriceFn {
  return (key) => {
    const override = assumptions.priceOverrides?.[key];
    return typeof override === 'number' && Number.isFinite(override) && override >= 0 ? override : ILLUSTRATIVE_PRICES[key].value;
  };
}

interface ModelResult {
  lines: CostLine[];
  notes?: string[];
  includedElsewhere?: boolean;
  /** An essential usage input is missing; the figure understates the real cost. */
  incomplete?: string;
}

type CostModel = (p: PropertyValues, price: PriceFn, hpm: number) => ModelResult;

const num = (p: PropertyValues, key: string, fallback = 0): number => (typeof p[key] === 'number' ? (p[key] as number) : fallback);
const str = (p: PropertyValues, key: string, fallback = ''): string => (typeof p[key] === 'string' ? (p[key] as string) : fallback);
const bool = (p: PropertyValues, key: string): boolean => p[key] === true;

function line(label: string, quantity: number, unit: string, unitPrice: number): CostLine {
  return { label, quantity, unit, unitPrice, monthly: quantity * unitPrice };
}

/**
 * Usage volumes the learner estimates (tokens, events, rows, data processed, log ingestion,
 * activity runs) are shown from half to double the entered value. A guess about usage is
 * rarely closer than that; the expected figure stays the value entered.
 */
export const USAGE_RANGE = { low: 0.5, high: 2 } as const;

/** Marks a line as driven by an estimated usage volume. */
const usage = (l: CostLine): CostLine => ({ ...l, low: l.monthly * USAGE_RANGE.low, high: l.monthly * USAGE_RANGE.high });

/** Marks a line whose quantity the design bounds, e.g. autoscaling between a minimum and a maximum. */
const between = (l: CostLine, lowQty: number, highQty: number): CostLine => ({ ...l, low: lowQty * l.unitPrice, high: highQty * l.unitPrice });

/** Sets who bills the line when it differs from its component (e.g. the VMs behind classic Databricks compute). */
const billedBy = (l: CostLine, family: CostFamily): CostLine => ({ ...l, family });

const VM_KEYS: Record<string, { vm: PriceKey; dbu: PriceKey }> = {
  D4ds_v5: { vm: 'vm.D4ds_v5', dbu: 'dbuPerHour.D4ds_v5' },
  D8ds_v5: { vm: 'vm.D8ds_v5', dbu: 'dbuPerHour.D8ds_v5' },
  D16ds_v5: { vm: 'vm.D16ds_v5', dbu: 'dbuPerHour.D16ds_v5' },
  E8ds_v5: { vm: 'vm.E8ds_v5', dbu: 'dbuPerHour.E8ds_v5' },
};

const SQL_WAREHOUSE_DBU: Record<string, number> = { '2XS': 4, XS: 6, S: 12, M: 24, L: 40 };
const FABRIC_CU: Record<string, number> = { F8: 8, F16: 16, F32: 32, F64: 64, F128: 128 };

/** Monthly ADLS cost for a property set — exported so rules can quantify savings. */
export function adlsMonthly(p: PropertyValues, price: PriceFn): ModelResult {
  const gb = num(p, 'capacityTB') * 1024;
  const redundancy = str(p, 'redundancy', 'LRS');
  const mult = redundancy === 'LRS' ? 1 : price(`adls.redundancy.${redundancy}` as PriceKey);
  const lines: CostLine[] = [];
  const notes: string[] = [];
  if (bool(p, 'lifecyclePolicy')) {
    const hot = price('adls.lifecycle.hotShare');
    const cool = price('adls.lifecycle.coolShare');
    const cold = Math.max(0, 1 - hot - cool);
    lines.push(line(tx`Hot tier (${Math.round(hot * 100)}%, ${redundancy})`, gb * hot, tr('GB-month'), price('adls.hot') * mult));
    lines.push(line(tx`Cool tier (${Math.round(cool * 100)}%, ${redundancy})`, gb * cool, tr('GB-month'), price('adls.cool') * mult));
    lines.push(line(tx`Cold tier (${Math.round(cold * 100)}%, ${redundancy})`, gb * cold, tr('GB-month'), price('adls.cold') * mult));
    notes.push(tr('Lifecycle rules assumed to tier aging data automatically.'));
  } else {
    lines.push(line(tx`Hot tier (${redundancy})`, gb, tr('GB-month'), price('adls.hot') * mult));
  }
  lines.push(usage(line(tr('Read/write operations'), num(p, 'transactionsMillions'), tr('million ops'), price('adls.txPerMillion'))));
  return { lines, notes };
}

const AI_FUNCTION_TASKS: Record<string, { label: string; unit: string }> = {
  light: { label: tr('classify or decide'), unit: tr('thousand rows') },
  extract: { label: tr('extract'), unit: tr('thousand rows') },
  parse: { label: tr('parse documents'), unit: tr('thousand pages') },
};

/** Adds AI Functions inference to the compute that calls them; the compute itself is billed as usual. */
function withAiFunctions(model: CostModel): CostModel {
  return (p, price, hpm) => {
    const r = model(p, price, hpm);
    const mode = str(p, 'aiFunctions', 'none');
    if (mode === 'ai-query') return { ...r, notes: [...(r.notes ?? []), tr('ai_query tokens are billed on the model endpoint it calls.')] };
    if (mode !== 'task') return r;
    const task = str(p, 'aiFunctionWorkload', 'light');
    const t = AI_FUNCTION_TASKS[task] ?? AI_FUNCTION_TASKS.light;
    const qty = num(p, 'aiFunctionThousands');
    return {
      ...r,
      lines: [...r.lines, billedBy(usage(line(tx`AI Functions inference (${t.label})`, qty, t.unit, price(`aiFunctions.${task}` as PriceKey))), 'ai')],
      notes: [...(r.notes ?? []), tr('AI Functions inference is billed on top of the compute that runs the query. Rates vary with text length and document complexity.')],
      ...(qty === 0 ? { incomplete: tr('AI Functions volume not estimated: set rows or pages per month.') } : {}),
    };
  };
}

export const COST_MODELS: Record<string, CostModel> = {
  included: () => ({ lines: [], includedElsewhere: true, notes: [tr('No separate charge — billed through the compute or service that runs it.')] }),

  'external-source': () => ({ lines: [], includedElsewhere: true, notes: [tr('Source system outside the platform.')] }),
  'entra-id': () => ({ lines: [], includedElsewhere: true, notes: [tr('Assumed already licensed organisation-wide (excluded).')] }),

  adf: (p, price) => {
    const runs = num(p, 'pipelines') * num(p, 'runsPerDay') * num(p, 'activitiesPerRun') * 30;
    const shir = bool(p, 'selfHostedIR');
    const movementHours = (num(p, 'dataMovementGBPerDay') * 30) / Math.max(1, price('adf.gbPerDiuHour'));
    const lines = [usage(line(tx`Activity runs (${shir ? 'self-hosted IR' : tr('Azure IR')})`, runs / 1000, tr('1,000 runs'), price(shir ? 'adf.activityRunsShir' : 'adf.activityRuns')))];
    if (shir) {
      lines.push(usage(line(tr('Data movement on self-hosted IR'), movementHours, tr('hours'), price('adf.shirHour'))));
      lines.push(line(tr('Self-hosted IR VMs'), num(p, 'shirNodes', 1), tr('nodes'), price('shir.vmMonthly')));
    } else {
      lines.push(usage(line(tr('Data movement (Azure IR)'), movementHours, tr('DIU-hours'), price('adf.diuHour'))));
    }
    return { lines };
  },

  'event-hubs': (p, price, hpm) => {
    const tier = str(p, 'tier', 'standard');
    const units = num(p, 'throughputUnits', 1);
    if (tier === 'premium') return { lines: [line(tr('Processing units'), units * hpm, tr('PU-hours'), price('eventhubs.premium.puHour'))], notes: [tr('Premium includes ingress and capture.')] };
    if (tier === 'dedicated') return { lines: [line(tr('Capacity units'), units * hpm, tr('CU-hours'), price('eventhubs.dedicated.cuHour'))] };
    const eventsMillions = (num(p, 'eventsPerSecond') * 86400 * 30) / 1e6;
    const lines = [
      line(tr('Throughput units'), units * hpm, tr('TU-hours'), price('eventhubs.standard.tuHour')),
      usage(line(tr('Ingress events'), eventsMillions, tr('million events'), price('eventhubs.ingressPerMillion'))),
    ];
    if (bool(p, 'captureEnabled')) lines.push(line(tr('Capture'), units * hpm, tr('TU-hours'), price('eventhubs.captureTuHour')));
    return { lines };
  },

  'iot-hub': (p, price) => {
    const tier = str(p, 'tier', 'S1');
    return { lines: [line(tx`IoT Hub ${tier} units`, num(p, 'units', 1), tr('units'), price(`iothub.${tier}` as PriceKey))] };
  },

  'azure-functions': (p, price) => {
    if (str(p, 'plan') === 'premium') {
      return { lines: [line(tr('Premium EP1 instances'), num(p, 'premiumInstances', 1), tr('instances'), price('functions.premiumInstance'))] };
    }
    const executions = num(p, 'executionsMillions') * 1e6;
    const gbSeconds = executions * (num(p, 'avgDurationMs') / 1000) * (num(p, 'memoryMB') / 1024);
    return {
      lines: [
        line(tr('Executions beyond free grant'), Math.max(0, executions - 1e6) / 1e6, tr('million'), price('functions.perMillion')),
        line(tr('Execution time beyond free grant'), Math.max(0, gbSeconds - 400_000), tr('GB-s'), price('functions.gbSecond')),
      ],
      notes: [tr('Consumption plan includes 1M executions and 400,000 GB-s per month.')],
    };
  },

  'lakeflow-connect': (p, price) => {
    const dbu = num(p, 'pipelineDbuPerHour') * num(p, 'hoursPerDay') * 30;
    const lines = [line(tr('Serverless ingestion pipelines'), dbu, tr('DBU'), price('dbu.pipelines.serverless'))];
    if (GATEWAY_CONNECTORS.includes(str(p, 'connector'))) lines.push(line(tr('Ingestion gateway (always on)'), 1, tr('gateway'), price('lakeflowConnect.gatewayMonthly')));
    return { lines };
  },

  adls: (p, price) => adlsMonthly(p, price),

  'azure-sql': (p, price) => {
    const tier = str(p, 'tier', 'gp');
    const vc = num(p, 'vCores', 2);
    const lines: CostLine[] = [];
    if (tier === 'serverless') lines.push(line(tr('Serverless vCore-hours'), vc * num(p, 'activeHoursPerDay', 10) * 30, tr('vCore-hours'), price('sqldb.serverless.vcoreHour')));
    else lines.push(line(tx`${tier.toUpperCase()} vCores`, vc, tr('vCore-months'), price(`sqldb.${tier}.vcore` as PriceKey)));
    lines.push(line(tr('Storage'), num(p, 'storageGB'), tr('GB-month'), price('sqldb.storageGB')));
    return { lines };
  },

  'sql-mi': (p, price) => {
    const tier = str(p, 'tier', 'gp');
    return {
      lines: [
        line(tx`${tier.toUpperCase()} vCores`, num(p, 'vCores', 8), tr('vCore-months'), price(`sqlmi.${tier}.vcore` as PriceKey)),
        line(tr('Storage beyond 32 GB'), Math.max(0, num(p, 'storageGB') - 32), tr('GB-month'), price('sqldb.storageGB')),
      ],
    };
  },

  'cosmos-db': (p, price) => {
    const mode = str(p, 'capacityMode', 'autoscale');
    const regions = num(p, 'regions', 1);
    const lines: CostLine[] = [];
    const notes: string[] = [];
    if (mode === 'serverless') {
      lines.push(usage(line(tr('Request units consumed'), num(p, 'millionRUPerMonth') * regions, tr('million RU'), price('cosmos.serverlessPerMillionRU'))));
    } else if (mode === 'autoscale') {
      const maxUnits = (num(p, 'requestUnits') / 100) * regions;
      // Autoscale runs between 10% of the maximum and the maximum.
      lines.push(between(line(tr('Autoscale throughput (avg. 50% of max)'), maxUnits * 0.5, tr('100 RU/s-months'), price('cosmos.per100RU') * price('cosmos.autoscaleFactor')), maxUnits * 0.1, maxUnits));
      notes.push(tr('Autoscale bills the highest RU/s reached each hour; average assumed at 50% of max, between 10% and 100%.'));
    } else {
      lines.push(line(tr('Provisioned throughput'), (num(p, 'requestUnits') / 100) * regions, tr('100 RU/s-months'), price('cosmos.per100RU')));
    }
    lines.push(line(tr('Storage (all regions)'), num(p, 'storageGB') * regions, tr('GB-month'), price('cosmos.storageGB')));
    return { lines, notes };
  },

  'databricks-compute': (p, price) => {
    const vmKeys = VM_KEYS[str(p, 'nodeType', 'D8ds_v5')] ?? VM_KEYS.D8ds_v5;
    const maxWorkers = num(p, 'workers', 1);
    const minWorkers = bool(p, 'autoscaling') ? Math.min(num(p, 'minWorkers', 1), maxWorkers) : maxWorkers;
    const avgWorkers = bool(p, 'autoscaling') ? Math.max(minWorkers, (maxWorkers * num(p, 'avgUtilization', 60)) / 100) : maxWorkers;
    const hours = num(p, 'hoursPerDay') * num(p, 'daysPerMonth', 30);
    const spot = bool(p, 'spotWorkers') ? 1 - price('spot.discount') : 1;
    const dbuRate = str(p, 'computeType') === 'all-purpose' ? price('dbu.allPurpose') : price('dbu.jobs');
    const photon = bool(p, 'photon') ? price('photon.dbuMultiplier') : 1;
    const nodes = avgWorkers + 1;
    const notes = [tx`${round1(avgWorkers)} average workers + 1 driver, ${round1(hours)} hours/month.`];
    if (bool(p, 'spotWorkers')) notes.push(tr('Workers on spot VMs (driver on-demand).'));
    const dbuPerNodeHour = price(vmKeys.dbu) * photon * hours;
    if (minWorkers < maxWorkers) notes.push(tx`Range: ${minWorkers} to ${maxWorkers} workers.`);
    return {
      lines: [
        between(line(tx`DBUs (${str(p, 'computeType') === 'all-purpose' ? 'all-purpose' : tr('jobs')}${photon > 1 ? tr(', Photon') : ''})`, nodes * dbuPerNodeHour, tr('DBU'), dbuRate), (minWorkers + 1) * dbuPerNodeHour, (maxWorkers + 1) * dbuPerNodeHour),
        billedBy(between(line(tr('Worker VMs'), avgWorkers * hours, tr('node-hours'), price(vmKeys.vm) * spot), minWorkers * hours, maxWorkers * hours), 'azure'),
        billedBy(line(tr('Driver VM'), hours, tr('node-hours'), price(vmKeys.vm)), 'azure'),
      ],
      notes,
    };
  },

  'serverless-compute': withAiFunctions((p, price) => {
    const factor = str(p, 'performanceMode') === 'standard' ? price('serverless.standardModeFactor') : 1;
    const dbu = num(p, 'dbuPerHour') * factor * num(p, 'hoursPerDay') * num(p, 'daysPerMonth', 30);
    return { lines: [line(tx`Serverless DBUs (${str(p, 'performanceMode')} mode)`, dbu, tr('DBU'), price('dbu.serverlessJobs'))], notes: [tr('VM cost is included in the serverless DBU price.')] };
  }),

  'lakeflow-pipelines': withAiFunctions((p, price) => {
    const hoursPerDay = str(p, 'mode') === 'continuous' ? 24 : num(p, 'hoursPerDay');
    const hours = hoursPerDay * 30;
    if (bool(p, 'serverless')) {
      return { lines: [line(tr('Serverless pipeline DBUs'), num(p, 'dbuPerHour') * hours, tr('DBU'), price('dbu.pipelines.serverless'))] };
    }
    const edition = str(p, 'edition', 'advanced');
    const nodes = num(p, 'workers', 2) + 1;
    return {
      lines: [
        line(tx`Pipeline DBUs (${edition})`, nodes * price('dbuPerHour.D8ds_v5') * hours, tr('DBU'), price(`dbu.pipelines.${edition}` as PriceKey)),
        billedBy(line(tr('Pipeline VMs (D8ds_v5)'), nodes * hours, tr('node-hours'), price('vm.D8ds_v5')), 'azure'),
      ],
      notes: [tr('Classic pipelines assumed on Standard_D8ds_v5 nodes.')],
    };
  }),

  'dbsql-warehouse': withAiFunctions((p, price) => {
    const type = str(p, 'warehouseType', 'serverless');
    const dbuPerHour = SQL_WAREHOUSE_DBU[str(p, 'size', 'S')] ?? 12;
    const minC = num(p, 'minClusters', 1);
    const maxC = Math.max(minC, num(p, 'maxClusters', 1));
    const avgClusters = minC + (maxC - minC) * 0.25;
    const hours = num(p, 'hoursPerDay') * num(p, 'daysPerMonth', 22);
    const dbu = dbuPerHour * avgClusters * hours;
    const [dbuLow, dbuHigh] = [dbuPerHour * minC * hours, dbuPerHour * maxC * hours];
    const lines = [between(line(tx`${type[0].toUpperCase()}${type.slice(1)} warehouse DBUs`, dbu, tr('DBU'), price(`dbu.sql.${type}` as PriceKey)), dbuLow, dbuHigh)];
    if (type !== 'serverless') lines.push(billedBy(between(line(tr('Warehouse VMs (approx.)'), dbu, tr('DBU-hours'), price('sql.vmPerDbu')), dbuLow, dbuHigh), 'azure'));
    return { lines, notes: [tx`Average ${round1(avgClusters)} active clusters (scale-out assumed 25% of the time).`] };
  }),

  'model-serving': (p, price) => {
    const purpose = str(p, 'purpose', 'custom-model');
    const billing = purpose === 'custom-model' ? 'provisioned' : str(p, 'billing', 'provisioned');
    if (billing === 'external') {
      return { lines: [], includedElsewhere: true, notes: [tr('Tokens are billed by the external model provider. Add that provider (for example Azure OpenAI) to estimate them.')] };
    }
    if (billing === 'pay-per-token') {
      const input = num(p, 'inputTokensMillions');
      const output = purpose === 'llm' ? num(p, 'outputTokensMillions') : 0;
      const tier = purpose === 'embedding' ? 'embedding' : str(p, 'modelTier', 'frontier');
      const lines = [usage(line(purpose === 'embedding' ? tr('Embedding tokens') : tr('Input tokens'), input, tr('million tokens'), price(`fmapi.${tier}.input` as PriceKey)))];
      if (purpose === 'llm') lines.push(usage(line(tr('Output tokens'), output, tr('million tokens'), price(`fmapi.${tier}.output` as PriceKey))));
      return input === 0
        ? { lines, incomplete: tr('Token volume not estimated: set input (and output) tokens per month.'), notes: [tr('Pay-per-token: no cost while idle, spend grows with every request and with the size of the retrieved context.')] }
        : { lines, notes: [tr('Pay-per-token: no cost while idle, spend grows with every request and with the size of the retrieved context.')] };
    }
    const share = bool(p, 'scaleToZero') ? num(p, 'activeShare', 100) / 100 : 1;
    const hours = num(p, 'hoursPerDay') * 30 * share;
    return { lines: [line(tr('Endpoint hours'), hours, tr('endpoint-hours'), price(`serving.${str(p, 'size', 'cpu.small')}` as PriceKey))] };
  },

  'databricks-apps': (p, price) => {
    const dbuPerHour = { medium: 0.5, large: 1, xlarge: 3 }[str(p, 'size', 'medium')] ?? 0.5;
    const hours = num(p, 'hoursPerDay', 24) * num(p, 'daysPerMonth', 30);
    return {
      lines: [line(tx`App compute (${str(p, 'size', 'medium')})`, dbuPerHour * hours, tr('DBU'), price('dbu.apps'))],
      notes: [tr('Billed for every hour the app is running, with or without users. A stopped app is not billed.')],
    };
  },

  'aibi-dashboards': () => ({
    lines: [],
    includedElsewhere: true,
    notes: [tr('No separate charge: queries are billed on the SQL warehouse. Genie is free for users until 31 January 2027; calls by service principals are billed.')],
  }),

  'unity-gateway': (p) => {
    const logging = bool(p, 'usageTracking') || bool(p, 'inferenceTables');
    return {
      lines: [],
      includedElsewhere: !logging,
      notes: [tr('Model tokens are billed on the model endpoint or by the external provider, not by the gateway.')],
      ...(logging ? { incomplete: tr('Usage tracking and inference tables are billed per KB of logged payload; this estimate does not include them.') } : {}),
    };
  },

  'vector-search': (p, price, hpm) => ({ lines: [line(tr('Endpoint units'), num(p, 'endpointUnits', 1) * hpm, tr('unit-hours'), price('vectorSearch.unit'))] }),

  'azure-openai': (p, price) => {
    const cls = str(p, 'modelClass', 'mini');
    if (cls === 'embedding') return { lines: [usage(line(tr('Embedding tokens'), num(p, 'inputTokensMillions'), tr('million tokens'), price('aoai.embedding.input')))] };
    return {
      lines: [
        usage(line(tr('Input tokens'), num(p, 'inputTokensMillions'), tr('million tokens'), price(`aoai.${cls}.input` as PriceKey))),
        usage(line(tr('Output tokens'), num(p, 'outputTokensMillions'), tr('million tokens'), price(`aoai.${cls}.output` as PriceKey))),
      ],
    };
  },

  'key-vault': (p, price) => {
    const lines = [usage(line(tr('Operations'), num(p, 'operationsPer10k'), tr('10k operations'), price('keyvault.per10kOps')))];
    if (str(p, 'tier') === 'premium') lines.push(line(tr('HSM-protected keys'), num(p, 'hsmKeys'), tr('keys'), price('keyvault.hsmKey')));
    return { lines };
  },

  'databricks-workspace': (p, price, hpm) => {
    const link = str(p, 'onPremConnectivity', 'none');
    if (link === 'vpn') return { lines: [line(tr('VPN gateway to on-premises'), hpm, tr('gateway-hours'), price('network.vpnGatewayHour'))], notes: [tr('Site-to-site VPN; data transfer and the on-prem device are not modelled.')] };
    if (link === 'expressroute') {
      return {
        lines: [
          line(tr('ExpressRoute gateway'), hpm, tr('gateway-hours'), price('network.expressRouteGatewayHour')),
          line(tr('ExpressRoute circuit'), 1, tr('circuit-months'), price('network.expressRouteCircuitMonth')),
        ],
        notes: [tr('Metered circuit; outbound data and the connectivity provider’s charges are not modelled. If a shared hub already pays for it, override these prices to 0.')],
      };
    }
    return { lines: [], includedElsewhere: true, notes: [tr('No separate charge — billed through the compute that runs in the workspace.')] };
  },
  'private-link': (p, price, hpm) => ({
    lines: [
      line(tr('Private endpoints'), num(p, 'endpoints') * hpm, tr('endpoint-hours'), price('privatelink.endpointHour')),
      usage(line(tr('Data processed'), num(p, 'dataProcessedTB') * 1024, tr('GB'), price('privatelink.perGB'))),
    ],
  }),

  vnet: (p, price) => ({
    lines: num(p, 'peeringTB') > 0 ? [usage(line(tr('Peered traffic (in + out)'), num(p, 'peeringTB') * 1024 * 2, tr('GB'), price('network.peeringPerGB')))] : [],
    notes: [tr('The VNet itself is free.')],
    includedElsewhere: num(p, 'peeringTB') <= 0,
  }),
  'azure-firewall': (p, price, hpm) => {
    const sku = str(p, 'sku', 'standard');
    return {
      lines: [
        line(tx`Azure Firewall ${sku}`, hpm, tr('deployment-hours'), price(`network.firewallHour.${sku}` as PriceKey)),
        usage(line(tr('Data processed'), num(p, 'dataProcessedTB') * 1024, tr('GB'), price(sku === 'basic' ? 'network.firewallPerGB.basic' : 'network.firewallPerGB'))),
      ],
      notes: [tr('Usually one firewall in the hub, shared by every environment.')],
    };
  },
  'nat-gateway': (p, price, hpm) => ({
    lines: [
      line(tr('NAT gateway'), hpm, tr('gateway-hours'), price('network.natGatewayHour')),
      line(tr('Public IP addresses'), num(p, 'publicIps', 1) * hpm, tr('IP-hours'), price('network.publicIpHour')),
      usage(line(tr('Data processed'), num(p, 'dataProcessedTB') * 1024, tr('GB'), price('network.natPerGB'))),
    ],
  }),
  'vpn-gateway': (p, price, hpm) => {
    const sku = str(p, 'sku', 'VpnGw1');
    return {
      lines: [line(tx`VPN gateway (${sku})`, hpm, tr('gateway-hours'), price(sku === 'VpnGw1' ? 'network.vpnGatewayHour' : (`network.vpnGatewayHour.${sku}` as PriceKey)))],
      notes: [tr('Data transfer and the on-premises VPN device are not modelled.')],
    };
  },
  'expressroute-gateway': (p, price, hpm) => {
    const sku = str(p, 'sku', 'ErGw1AZ');
    const lines = [line(tx`ExpressRoute gateway (${sku})`, hpm, tr('gateway-hours'), price(sku === 'ErGw1AZ' ? 'network.expressRouteGatewayHour' : (`network.expressRouteGatewayHour.${sku}` as PriceKey)))];
    if (str(p, 'circuit', 'existing') === 'metered-1g') lines.push(line(tr('ExpressRoute circuit (1 Gbps, metered)'), 1, tr('circuit-months'), price('network.expressRouteCircuitMonth')));
    return {
      lines,
      notes: [str(p, 'circuit', 'existing') === 'metered-1g' ? tr('Metered circuit; outbound data and the connectivity provider’s charges are not modelled.') : tr('Uses an existing circuit, paid elsewhere (excluded).')],
    };
  },
  'dns-private-resolver': (p, price, hpm) => ({
    lines: [line(tr('Resolver endpoints'), (num(p, 'inboundEndpoints') + num(p, 'outboundEndpoints')) * hpm, tr('endpoint-hours'), price('network.dnsResolverEndpointHour'))],
  }),
  bastion: (p, price, hpm) => {
    const sku = str(p, 'sku', 'basic');
    return { lines: [line(tx`Azure Bastion ${sku}`, hpm, tr('hours'), price(`network.bastionHour.${sku}` as PriceKey))], notes: [tr('Outbound data is not modelled.')] };
  },
  'databricks-ncc': (p, price, hpm) => ({
    lines: [
      line(tr('Serverless private endpoints'), num(p, 'privateEndpoints') * hpm, tr('endpoint-hours'), price('privatelink.endpointHour')),
      usage(line(tr('Data processed'), num(p, 'dataProcessedTB') * 1024, tr('GB'), price('privatelink.perGB'))),
    ],
    notes: [tr('Billed through Databricks; modelled at Azure private endpoint rates.')],
  }),

  'azure-monitor': (p, price) => {
    const perDay = num(p, 'ingestGBPerDay');
    const extraDays = Math.max(0, num(p, 'retentionDays', 31) - 31);
    return {
      lines: [
        usage(line(tr('Log ingestion'), perDay * 30, tr('GB'), price('monitor.ingestGB'))),
        usage(line(tr('Extended retention (steady state)'), perDay * extraDays, tr('GB-month'), price('monitor.retentionGB'))),
        line(tr('Log alert rules'), num(p, 'alertRules'), tr('rules'), price('monitor.alertRule')),
      ],
    };
  },

  purview: (p, price, hpm) => ({
    lines: [
      line(tr('Data Map capacity'), num(p, 'capacityUnits', 1) * hpm, tr('CU-hours'), price('purview.capacityUnitHour')),
      usage(line(tr('Scanning'), num(p, 'scanVcoreHours'), tr('vCore-hours'), price('purview.scanVcoreHour'))),
    ],
  }),

  'devops-repos': (p, price) => ({ lines: [line(tr('Basic users beyond 5 free'), Math.max(0, num(p, 'users') - 5), tr('users'), price('devops.basicUser'))] }),

  'devops-pipelines': (p, price) => ({
    lines: [
      line(tr('Microsoft-hosted parallel jobs beyond 1 free'), Math.max(0, num(p, 'hostedParallelJobs') - 1), tr('jobs'), price('devops.hostedParallelJob')),
      line(tr('Self-hosted parallel jobs beyond 1 free'), Math.max(0, num(p, 'selfHostedParallelJobs') - 1), tr('jobs'), price('devops.selfHostedParallelJob')),
    ],
  }),

  'power-bi': (p, price, hpm) => {
    const licensing = str(p, 'licensing', 'pro');
    const creators = num(p, 'creators');
    const viewers = num(p, 'viewers');
    if (licensing === 'ppu') return { lines: [line(tr('Premium Per User licences'), creators + viewers, tr('users'), price('powerbi.ppu'))] };
    if (licensing === 'capacity') {
      const sku = str(p, 'capacitySku', 'F64');
      const cu = FABRIC_CU[sku] ?? 64;
      const lines = [
        line(tx`Fabric ${sku} capacity`, cu * hpm, tr('CU-hours'), price('fabric.cuHour')),
        line(tr('Pro licences for creators'), creators, tr('users'), price('powerbi.pro')),
      ];
      if (cu < 64) lines.push(line(tx`Pro licences for viewers (required below F64)`, viewers, tr('users'), price('powerbi.pro')));
      return { lines, notes: [tr('Pay-as-you-go capacity; reserved capacity is roughly 40% cheaper.')] };
    }
    return { lines: [line(tr('Pro licences'), creators + viewers, tr('users'), price('powerbi.pro'))] };
  },
};

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Who bills a component by default: AI model usage, Databricks (DBUs, serverless, Apps) or Azure. */
function familyOf(gn: GraphNode): CostFamily {
  if (gn.def.category === 'ai' && gn.def.type !== 'mlflow') return 'ai';
  return gn.def.vendor === 'databricks' ? 'databricks' : 'azure';
}

export function environmentBreakdown(arch: Pick<Architecture, 'settings'>): { total: number; nonProd: number } {
  // Every declared name counts (dev, uat, qa, staging, custom…); one environment is production.
  const envs = summarizeEnvironments(arch.settings.environments);
  return { total: Math.max(1, envs.count), nonProd: envs.nonProductionCount };
}

/**
 * `gatewayDrawn`: an ExpressRoute or VPN gateway component is on the canvas. The workspace's
 * on-premises connectivity setting then only describes the route; the gateway component
 * carries the cost, so it is not counted twice.
 */
export function costForNode(gn: GraphNode, assumptions: CostAssumptions, nonProdCount: number, gatewayDrawn = false): ComponentCost {
  const price = makePriceFn(assumptions);
  const model = COST_MODELS[gn.def.pricingKey] ?? COST_MODELS.included;
  const result: ModelResult =
    gatewayDrawn && gn.def.type === 'databricks-workspace' && str(gn.props, 'onPremConnectivity', 'none') !== 'none'
      ? { lines: [], includedElsewhere: true, notes: [tr('The on-premises gateway is costed on its own component.')] }
      : model(gn.props, price, assumptions.hoursPerMonth);
  const region = assumptions.regionFactor;
  const family = familyOf(gn);
  const lines = result.lines.map((l) => ({
    ...l,
    unitPrice: l.unitPrice * region,
    monthly: l.monthly * region,
    ...(l.low !== undefined ? { low: l.low * region } : {}),
    ...(l.high !== undefined ? { high: l.high * region } : {}),
    family: l.family ?? family,
  }));
  const production = lines.reduce((s, l) => s + l.monthly, 0);
  const envFactor = gn.def.environmentScoped ? 1 + assumptions.nonProdFactor * nonProdCount : 1;
  const nonProduction = production * (envFactor - 1);
  // A service billed on estimated usage with no usage entered would show as free: say so instead.
  // Lines with a free tier (DevOps, Functions) are not usage lines, so a genuine $0 stays $0.
  const usageLines = lines.filter((l) => l.low !== undefined);
  const incomplete = result.incomplete
    ?? (!result.includedElsewhere && usageLines.length > 0 && production === 0 ? tr('No usage entered: set the volumes in Configure to estimate it.') : undefined);
  return {
    nodeId: gn.node.id,
    type: gn.def.type,
    name: gn.label,
    category: gn.def.category,
    production,
    nonProduction,
    total: production + nonProduction,
    low: lines.reduce((s, l) => s + (l.low ?? l.monthly), 0) * envFactor,
    high: lines.reduce((s, l) => s + (l.high ?? l.monthly), 0) * envFactor,
    lines,
    notes: result.notes ?? [],
    includedElsewhere: !!result.includedElsewhere,
    incomplete,
  };
}

export function calculateCost(arch: Architecture, graph: ArchitectureGraph = new ArchitectureGraph(arch)): CostReport {
  const { total: envCount, nonProd } = environmentBreakdown(arch);
  const a = arch.assumptions;
  const gatewayDrawn = graph.has('hybrid-network');
  const components = graph.nodes.map((gn) => costForNode(gn, a, nonProd, gatewayDrawn));
  const total = components.reduce((s, c) => s + c.total, 0);
  const production = components.reduce((s, c) => s + c.production, 0);
  const byFamily: Record<CostFamily, number> = { azure: 0, databricks: 0, ai: 0 };
  for (const c of components) {
    const scale = c.production ? c.total / c.production : 1;
    for (const l of c.lines) byFamily[l.family ?? 'azure'] += l.monthly * scale;
  }
  const byCategoryMap = new Map<ComponentCategory, number>();
  for (const c of components) byCategoryMap.set(c.category, (byCategoryMap.get(c.category) ?? 0) + c.total);
  const byCategory = CATEGORY_ORDER.filter((c) => byCategoryMap.has(c)).map((category) => ({ category, total: byCategoryMap.get(category)! }));
  const scenario = getScenario(arch.scenarioId);
  const budget = scenario ? scenario.budget.monthlyUSD : null;
  const topDrivers = [...components].filter((c) => c.total > 0).sort((x, y) => y.total - x.total).slice(0, 3);
  return {
    currency: 'USD',
    total,
    low: components.reduce((s, c) => s + c.low, 0),
    high: components.reduce((s, c) => s + c.high, 0),
    byFamily,
    production,
    nonProduction: total - production,
    components,
    byCategory,
    budget,
    remaining: budget === null ? null : budget - total,
    utilization: budget === null || budget === 0 ? null : total / budget,
    topDrivers,
    incomplete: components.filter((x) => x.incomplete).map((x) => `${x.name}: ${x.incomplete}`),
    assumptions: [
      tx`${envCount} environment${envCount === 1 ? '' : 's'} (${summarizeEnvironments(arch.settings.environments).names.join(', ')}); each non-production environment sized at ${Math.round(a.nonProdFactor * 100)}% of production for environment-scoped services.`,
      tx`Region price factor ×${a.regionFactor}; ${a.hoursPerMonth} hours per month.`,
      tr('Pay-as-you-go list prices, rounded; no reservations, savings plans or negotiated discounts.'),
      tr('Existing organisation-wide licences (Entra ID) are excluded; Power BI licences are included as configured.'),
      tx`Usage volumes you enter (tokens, events, rows, data processed, log ingestion, activity runs) are shown from ${Math.round(USAGE_RANGE.low * 100)}% to ${Math.round(USAGE_RANGE.high * 100)}% of the value as the low and high estimates; autoscaling compute ranges from its minimum to its maximum size.`,
      tr('Network egress, support plans and taxes are not modelled.'),
    ],
  };
}
