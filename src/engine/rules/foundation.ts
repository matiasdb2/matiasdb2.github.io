/**
 * Foundation rules: architectural layers, data paths, streaming, orchestration,
 * data quality, serving and graph hygiene.
 */
import type { Finding } from '../../types';
import { makeFinding, type ValidationRule } from './types';
import { assessFederation, onPremLinkLabel } from '../connectivity';
import type { ArchitectureGraph, GraphNode } from '../dependency-engine';
import { INGESTION_METHODS, SOURCE_SPECS, type IngestionMethod } from '../../data/source-catalog';
import { onPremSourceNodes } from './sources';
import { siteNumberLocale, tr, tx } from '../../i18n/site';

/** Sources wired to a component that implements their ingestion method. */
function ingestedSources(graph: ArchitectureGraph): GraphNode[] {
  return graph.nodes.filter((s) => {
    const spec = SOURCE_SPECS[s.def.type];
    if (!spec) return false;
    const method = (spec.methods.includes(s.props.method as IngestionMethod) ? s.props.method : spec.methods[0]) as IngestionMethod;
    return graph.dataSuccessors(s.node.id).some((n) => INGESTION_METHODS[method].targets.includes(n.def.type));
  });
}

export const storageFoundationRule: ValidationRule = {
  id: 'storage-foundation',
  title: tr('Storage layer'),
  description: tr('A data platform needs durable storage, and a lakehouse needs a transactional table format.'),
  run({ graph }) {
    const out: Finding[] = [];
    if (!graph.nodes.length) return out;
    const hasLake = graph.has('lake-storage');
    const hasAnyStore = hasLake || graph.has('relational-store') || graph.has('operational-store');
    const ingestion = graph.nodes.filter((n) => n.def.category === 'ingestion');
    if (!hasAnyStore && ingestion.length && !graph.has('spark-compute')) {
      out.push(makeFinding('storage-foundation', 'no-storage', 'error', 'maintainability', {
        title: tr('Ingested data has nowhere to land'),
        what: tr('The design ingests data but has no storage layer.'),
        why: tr('Without durable storage there is no history, no replay after failures and nothing for analytics to read.'),
        fix: tr('Add Azure Data Lake Storage Gen2 as the landing and lakehouse layer and connect ingestion to it.'),
        suggestedComponents: ['adls'],
        nodeIds: ingestion.map((n) => n.node.id),
        tags: ['storage', 'ingestion'],
        weight: 2,
      }));
    }
    if (hasLake) {
      out.push(makeFinding('storage-foundation', 'lake', 'passed', 'maintainability', {
        title: tr('Lake storage layer present'),
        what: tr('ADLS Gen2 provides durable, low-cost storage decoupled from compute.'),
        why: tr('Separating storage from compute lets every engine share one copy of the data.'),
        tags: ['storage'],
      }));
      if (graph.has('spark-compute')) {
        if (graph.has('table-format')) {
          out.push(makeFinding('storage-foundation', 'delta', 'passed', 'maintainability', {
            title: tr('Transactional table format on the lake'),
            what: tr('Delta Lake adds ACID transactions, schema enforcement and time travel to lake storage.'),
            why: tr('Reliable MERGE/UPDATE and consistent reads are prerequisites for curated layers and BI.'),
            tags: ['storage', 'processing'],
          }));
        } else {
          out.push(makeFinding('storage-foundation', 'no-delta', 'recommendation', 'maintainability', {
            title: tr('Make the table layer explicit'),
            what: tr('Spark compute writes to the lake, but no table format / medallion layering is modelled.'),
            why: tr('Bronze/silver/gold Delta tables make data reliable, replayable and governable; plain files are not.'),
            fix: tr('Add Delta Lake between storage and processing and decide on your medallion layers.'),
            suggestedComponents: ['delta-lake'],
            tags: ['storage', 'processing'],
          }));
        }
      }
    }
    return out;
  },
};

const FILE_INGESTION_COMPUTE = new Set(['serverless-compute', 'databricks-compute', 'lakeflow-pipelines']);

/**
 * Files landed in ADLS (e.g. an ERP export) and read by Databricks compute that a Lakeflow job
 * orchestrates: ADLS → compute → ADLS/Delta, with lakeflow-jobs → compute.
 */
function landedFileIngestion(graph: ArchitectureGraph) {
  const found: { compute: GraphNode; source: GraphNode; destination: GraphNode; orchestrator: GraphNode }[] = [];
  for (const compute of graph.nodes.filter((n) => FILE_INGESTION_COMPUTE.has(n.def.type))) {
    const orchestrator = graph.neighbours(compute.node.id).find((n) => n.def.type === 'lakeflow-jobs');
    if (!orchestrator) continue;
    const source = graph.dataPredecessors(compute.node.id).find((n) => n.caps.has('lake-storage'));
    const destination = graph.dataSuccessors(compute.node.id).find((n) => n.node.id !== source?.node.id && (n.caps.has('lake-storage') || n.caps.has('table-format')));
    if (source && destination) found.push({ compute, source, destination, orchestrator });
  }
  return found;
}

export const ingestionPathsRule: ValidationRule = {
  id: 'ingestion-paths',
  title: tr('Ingestion paths'),
  description: tr('Every source type in the workload profile needs a way in, and every ingestion component needs a destination.'),
  run({ graph, profile, arch }) {
    const out: Finding[] = [];
    if (!graph.nodes.length) return out;
    const ingestion = graph.nodes.filter((n) => n.def.category === 'ingestion' && n.def.graph.emitsData);
    const landedFiles = landedFileIngestion(graph);
    const federation = assessFederation(graph.nodes, arch.edges);
    const reachableFederation = federation.filter((f) => f.reachable);
    if (!ingestion.length && !graph.has('cdc-ingestion') && !landedFiles.length && !reachableFederation.length && !ingestedSources(graph).length) {
      out.push(makeFinding('ingestion-paths', 'none', 'warning', 'maintainability', {
        title: tr('No ingestion path'),
        what: tr('Nothing in the design brings data into the platform.'),
        why: tr('A platform without ingestion only processes data that someone copies in manually.'),
        fix: tr('Add the ingestion services that match your sources: ADF or Lakeflow Connect for databases and SaaS, Event Hubs for events, Auto Loader for files. A Lakeflow job that runs compute reading files landed in ADLS and writing to the lake also counts.'),
        suggestedComponents: ['adf', 'lakeflow-connect', 'event-hubs', 'auto-loader'],
        tags: ['ingestion'],
        weight: 2,
      }));
    }
    const isStore = (n: { caps: Set<string> }) => n.caps.has('lake-storage') || n.caps.has('relational-store') || n.caps.has('operational-store');
    const dangling = ingestion.filter((n) => !graph.findDataPath((x) => x === n, isStore));
    for (const n of dangling) {
      out.push(makeFinding('ingestion-paths', `dangling:${n.node.id}`, 'warning', 'maintainability', {
        title: tx`${n.label} does not deliver data to storage`,
        what: tx`There is no data path from ${n.label} to a storage layer.`,
        why: tr('Ingested data that never lands is lost when retention expires or the process restarts.'),
        fix: tx`Connect ${n.label} (directly or through processing) to ADLS Gen2.`,
        suggestedComponents: ['adls'],
        nodeIds: [n.node.id],
        tags: ['ingestion'],
      }));
    }
    if (ingestion.length && !dangling.length) {
      out.push(makeFinding('ingestion-paths', 'landed', 'passed', 'maintainability', {
        title: tr('All ingestion lands in storage'),
        what: tr('Every ingestion component has a data path to a storage layer.'),
        why: tr('Landing raw data first enables replay, auditing and reprocessing.'),
        tags: ['ingestion'],
      }));
    }

    for (const f of landedFiles) {
      out.push(makeFinding('ingestion-paths', `files:${f.compute.node.id}`, 'passed', 'maintainability', {
        title: tr('Landed files are ingested'),
        what: tx`${f.orchestrator.label} runs ${f.compute.label}, which reads files from ${f.source.label} and writes to ${f.destination.label}.`,
        why: tr('Files exported to storage (for example an ERP extract) and picked up by a scheduled job are a valid batch ingestion path.'),
        nodeIds: [f.compute.node.id],
        tags: ['ingestion', 'files'],
      }));
    }

    // On-prem sources drawn on the canvas are checked one by one by the sources rule.
    if (profile.onPremSources && !onPremSourceNodes(graph).length) {
      if (graph.has('onprem-connectivity')) {
        const how = (n: { node: { id: string }; label: string }) => {
          const fed = reachableFederation.find((f) => f.node.node.id === n.node.id);
          return fed?.workspace ? tx`${n.label} (Lakehouse Federation over ${onPremLinkLabel(fed.workspace)})` : n.label;
        };
        out.push(makeFinding('ingestion-paths', 'onprem', 'passed', 'maintainability', {
          title: tr('On-premises sources reachable'),
          what: tx`${graph.withCapability('onprem-connectivity').map(how).join(', ')} can reach sources inside the corporate network.`,
          why: tr('Cloud services cannot reach private on-prem databases without a runtime or gateway inside a connected network.'),
          tags: ['onprem', 'ingestion'],
        }));
      } else {
        const adf = graph.ofType('adf');
        const connect = graph.ofType('lakeflow-connect');
        const blocked = federation.filter((f) => !f.reachable);
        const options =
          tr('Options: (a) Azure Data Factory with a self-hosted integration runtime; (b) Lakeflow Connect with its ingestion gateway over private connectivity; ') +
          tr('(c) Lakehouse Federation from a Pro/Classic SQL warehouse or classic compute, in a VNet-injected workspace with ExpressRoute or site-to-site VPN to the datacentre.');
        const first = adf.length
          ? tr('Enable a self-hosted integration runtime on Azure Data Factory (two nodes for production).')
          : connect.length
            ? tr('Enable private connectivity for the Lakeflow Connect SQL Server gateway (ExpressRoute/VPN).')
            : blocked.length
              ? tx`Fix the federation path: ${blocked[0].reasons.join(' ')}`
              : null;
        out.push(makeFinding('ingestion-paths', 'onprem-missing', 'error', 'maintainability', {
          title: tr('No connectivity to on-premises sources'),
          what: blocked.length
            ? tx`The workload depends on on-premises databases. Lakehouse Federation is configured, but it cannot reach them: ${blocked.flatMap((f) => f.reasons).join(' ')}`
            : tr('The workload depends on on-premises databases, but nothing in the design can reach them.'),
          why: tr('Azure-hosted integration runtimes and serverless compute cannot open connections into a private datacentre; classic compute can only through a VNet with a private route to it.'),
          fix: first ? `${first} ${options}` : options,
          suggestedComponents: ['adf', 'lakeflow-connect'],
          nodeIds: [...adf, ...connect, ...blocked.map((f) => f.node)].map((n) => n.node.id),
          tags: ['onprem', 'ingestion'],
          weight: 2,
        }));
      }
    }

    if (profile.streaming) {
      if (graph.has('stream-ingestion')) {
        out.push(makeFinding('ingestion-paths', 'stream', 'passed', 'scalability', {
          title: tr('Event ingestion in place'),
          what: tx`${graph.withCapability('stream-ingestion').map((n) => n.label).join(', ')} buffers events between producers and processing.`,
          why: tr('A buffer absorbs bursts and decouples producers from consumer maintenance windows.'),
          tags: ['streaming', 'ingestion'],
        }));
      } else {
        out.push(makeFinding('ingestion-paths', 'stream-missing', 'error', 'scalability', {
          title: tr('No event ingestion for streaming data'),
          what: tr('The workload includes event or telemetry data, but there is no streaming ingestion service.'),
          why: tr('Spark cannot accept pushes from thousands of producers; an event broker absorbs and buffers them.'),
          fix: tr('Add Azure Event Hubs (or IoT Hub for device management) and connect it to stream processing.'),
          suggestedComponents: ['event-hubs', 'iot-hub'],
          tags: ['streaming', 'ingestion'],
          weight: 2,
        }));
      }
    }
    return out;
  },
};

export const streamingRule: ValidationRule = {
  id: 'streaming',
  title: tr('Streaming design'),
  description: tr('Streams need consumers, correctly sized brokers and compute that actually runs when the stream does.'),
  run({ graph, profile }) {
    const out: Finding[] = [];
    const brokers = graph.withCapability('stream-ingestion');
    if (brokers.length && !graph.has('stream-processing')) {
      const captureOnly = graph.ofType('event-hubs').some((n) => n.props.captureEnabled === true);
      out.push(makeFinding('streaming', 'no-consumer', captureOnly ? 'recommendation' : 'warning', 'scalability', {
        title: captureOnly ? tr('Events are only captured, not processed') : tr('Events are ingested but never processed'),
        what: captureOnly
          ? tr('Event Hubs Capture writes events to storage in files every few minutes, but nothing processes them as a stream.')
          : tr('An event broker is present, but no stream-processing component consumes it.'),
        why: tr('Near-real-time value comes from processing events as they arrive; captured files only deliver batch latency.'),
        fix: tr('Add Spark Structured Streaming on Databricks compute, or a declarative pipeline with streaming tables.'),
        suggestedComponents: ['structured-streaming', 'lakeflow-pipelines'],
        nodeIds: brokers.map((n) => n.node.id),
        tags: ['streaming', 'processing', 'latency'],
      }));
    }

    // Broker capacity
    for (const eh of graph.ofType('event-hubs')) {
      const eps = Number(eh.props.eventsPerSecond) || 0;
      const kb = Number(eh.props.avgEventSizeKB) || 0;
      const configuredMBps = (eps * kb) / 1024;
      const mbps = Math.max(configuredMBps, profile.peakIngressMBps);
      const units = Number(eh.props.throughputUnits) || 1;
      const tier = String(eh.props.tier);
      const perUnit = tier === 'standard' ? 1 : tier === 'premium' ? 5 : 50;
      const required = Math.max(1, Math.ceil(mbps / perUnit), tier === 'standard' ? Math.ceil(eps / 1000) : 1);
      if (units < required) {
        const autoInflate = tier === 'standard' && eh.props.autoInflate === true;
        out.push(makeFinding('streaming', `eh-capacity:${eh.node.id}`, autoInflate ? 'recommendation' : 'error', 'scalability', {
          title: autoInflate ? tx`${eh.label} relies on auto-inflate for peak load` : tx`${eh.label} is undersized and will throttle`,
          what: tx`Expected ingress of ~${mbps.toLocaleString(siteNumberLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false })} MB/s needs about ${required} ${tier === 'standard' ? tr('throughput') : tr('processing')} units; ${units} configured.`,
          why: tr('Producers exceeding capacity receive throttling errors, and devices or apps may drop data.'),
          fix: autoInflate ? tr('Raise the baseline units if peaks are frequent, or confirm the auto-inflate maximum covers peak.') : tx`Increase units to at least ${required}, or enable auto-inflate.`,
          nodeIds: [eh.node.id],
          tags: ['streaming', 'scalability', 'seasonal'],
          weight: 1.5,
        }));
      } else {
        out.push(makeFinding('streaming', `eh-capacity:${eh.node.id}`, 'passed', 'scalability', {
          title: tx`${eh.label} sized for expected ingress`,
          what: tx`${units} unit(s) cover ~${mbps.toLocaleString(siteNumberLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false })} MB/s of expected ingress.`,
          why: tr('Correct broker sizing prevents throttling at peak.'),
          nodeIds: [eh.node.id],
          tags: ['streaming', 'scalability'],
        }));
      }
      const retention = Number(eh.props.retentionDays) || 1;
      if (tier === 'standard' && retention > 7) {
        out.push(makeFinding('streaming', `eh-retention:${eh.node.id}`, 'error', 'maintainability', {
          title: tx`${eh.label}: retention exceeds the Standard tier limit`,
          what: tx`Standard tier retains events for at most 7 days; ${retention} days configured.`,
          why: tr('The configuration cannot be deployed as designed.'),
          fix: tr('Reduce retention to ≤ 7 days and rely on Capture/Delta for history, or move to Premium.'),
          nodeIds: [eh.node.id],
          tags: ['streaming', 'retention'],
        }));
      }
    }
    for (const hub of graph.ofType('iot-hub')) {
      const perUnit = { S1: 400_000, S2: 6_000_000, S3: 300_000_000 }[String(hub.props.tier)] ?? 400_000;
      const capacity = perUnit * (Number(hub.props.units) || 1);
      const msgs = Number(hub.props.messagesPerDay) || 0;
      if (msgs > capacity) {
        out.push(makeFinding('streaming', `iot-quota:${hub.node.id}`, 'error', 'scalability', {
          title: tx`${hub.label} daily message quota exceeded`,
          what: tx`${msgs.toLocaleString(siteNumberLocale())} messages/day exceed the ${capacity.toLocaleString(siteNumberLocale())} quota of the configured units.`,
          why: tr('IoT Hub throttles devices once the daily quota is consumed.'),
          fix: tr('Add units, move to a higher tier, or batch readings at the edge.'),
          nodeIds: [hub.node.id],
          tags: ['streaming', 'scalability'],
        }));
      }
    }

    // Trigger vs latency vs compute hours
    const classic = graph.ofType('databricks-compute');
    for (const ss of graph.ofType('structured-streaming')) {
      const trigger = String(ss.props.trigger);
      if (trigger === 'availableNow' && profile.streamingLatencySeconds > 0 && profile.streamingLatencySeconds < 180) {
        out.push(makeFinding('streaming', `trigger:${ss.node.id}`, 'warning', 'scalability', {
          title: tr('Scheduled streaming cannot meet the latency target'),
          what: tx`The availableNow trigger processes data in scheduled batches; the requirement is ~${profile.streamingLatencySeconds}s end to end.`,
          why: tr('Scheduled incremental runs add start-up time and schedule gaps to every event’s latency.'),
          fix: tr('Use a processing-time trigger on always-on compute, or relax the latency requirement.'),
          nodeIds: [ss.node.id],
          tags: ['streaming', 'latency'],
        }));
      }
      if (profile.streamingLatencySeconds > 0 && Number(ss.props.latencySeconds) > profile.streamingLatencySeconds) {
        out.push(makeFinding('streaming', `latency:${ss.node.id}`, 'warning', 'scalability', {
          title: tr('Stream latency target exceeds the requirement'),
          what: tx`${ss.label} targets ${ss.props.latencySeconds}s; the workload requires ≤ ${profile.streamingLatencySeconds}s.`,
          why: tr('Business users expecting fresh telemetry will see stale data.'),
          fix: tr('Lower the trigger interval / latency target.'),
          nodeIds: [ss.node.id],
          tags: ['streaming', 'latency'],
        }));
      }
      if (trigger !== 'availableNow') {
        const streamingCompute = classic.filter((c) => ['streaming', 'mixed'].includes(String(c.props.workloadType)));
        const shortHours = (streamingCompute.length ? streamingCompute : classic).filter((c) => Number(c.props.hoursPerDay) < 24);
        if (shortHours.length && !graph.has('serverless-compute')) {
          out.push(makeFinding('streaming', `always-on:${ss.node.id}`, 'warning', 'cost', {
            title: tr('Continuous stream on part-time compute'),
            what: tx`${ss.label} runs continuously, but ${shortHours.map((c) => c.label).join(', ')} ${shortHours.length > 1 ? tr('are') : tr('is')} estimated at fewer than 24 hours/day.`,
            why: tr('Either the stream stops for part of the day (missing the latency target) or the cost estimate is understated.'),
            fix: tr('Set the streaming cluster to 24 hours/day (workload type "Streaming"), or switch to an availableNow trigger if latency allows.'),
            nodeIds: [ss.node.id, ...shortHours.map((c) => c.node.id)],
            tags: ['streaming', 'cost', 'latency'],
          }));
        }
        if (classic.some((c) => c.props.spotWorkers === true && ['streaming', 'mixed'].includes(String(c.props.workloadType)))) {
          out.push(makeFinding('streaming', `spot:${ss.node.id}`, 'warning', 'scalability', {
            title: tr('Streaming on spot VMs'),
            what: tr('A streaming cluster uses spot workers.'),
            why: tr('Spot evictions restart micro-batches and add latency spikes to a continuous stream.'),
            fix: tr('Use on-demand workers for streaming clusters; keep spot for fault-tolerant batch.'),
            tags: ['streaming', 'scalability'],
          }));
        }
      }
    }
    return out;
  },
};

export const orchestrationRule: ValidationRule = {
  id: 'orchestration',
  title: tr('Orchestration'),
  description: tr('Batch steps need a scheduler with retries; multiple orchestrators need clear boundaries.'),
  run({ graph }) {
    const out: Finding[] = [];
    const processing = graph.nodes.filter((n) => n.caps.has('batch-processing'));
    const orchestrators = graph.withCapability('orchestration');
    if (processing.length && !orchestrators.length) {
      out.push(makeFinding('orchestration', 'missing', 'warning', 'operations', {
        title: tr('No orchestration for batch processing'),
        what: tr('Batch processing exists, but nothing schedules it, orders its steps or retries failures.'),
        why: tr('Without orchestration, pipelines run by hand or by ad-hoc schedules with no dependency handling or recovery.'),
        fix: tr('Add Lakeflow Jobs for Databricks workloads (free orchestration), or use ADF when steps span many Azure services.'),
        suggestedComponents: ['lakeflow-jobs', 'adf'],
        nodeIds: processing.map((n) => n.node.id),
        tags: ['orchestration', 'operations'],
        weight: 1.5,
      }));
    } else if (orchestrators.length) {
      out.push(makeFinding('orchestration', 'present', 'passed', 'operations', {
        title: tr('Pipelines are orchestrated'),
        what: tx`${orchestrators.map((n) => n.label).join(tr(' and '))} schedule and coordinate processing.`,
        why: tr('Orchestration provides ordering, retries and a single place to see run history.'),
        tags: ['orchestration'],
      }));
    }
    const adf = graph.ofType('adf');
    const jobs = graph.ofType('lakeflow-jobs');
    if (adf.length && jobs.length) {
      const handoff = adf.some((a) => graph.edgesOf(a.node.id).some((e) => e.kind === 'control'));
      out.push(makeFinding('orchestration', 'two-orchestrators', handoff ? 'passed' : 'recommendation', 'operations', {
        title: handoff ? tr('Clear orchestration hand-off') : tr('Two orchestrators: define ownership'),
        what: handoff
          ? tr('ADF triggers Databricks processing explicitly, so responsibilities are visible.')
          : tr('Both Azure Data Factory and Lakeflow Jobs orchestrate work, with no explicit hand-off modelled.'),
        why: tr('Two schedulers without clear boundaries make failures hard to trace and lead to double-scheduling.'),
        fix: handoff ? undefined : tr('Typical split: ADF ingests from on-prem/SaaS and then triggers a Lakeflow Job that owns all transformations. Draw that control edge.'),
        nodeIds: [...adf, ...jobs].map((n) => n.node.id),
        tags: ['orchestration', 'operations'],
      }));
    }
    for (const j of jobs) {
      if (Number(j.props.retries) === 0) {
        out.push(makeFinding('orchestration', `retries:${j.node.id}`, 'recommendation', 'operations', {
          title: tr('Jobs have no retries'),
          what: tx`${j.label} is configured with zero retries per task.`,
          why: tr('Transient failures (spot evictions, source timeouts) then require manual reruns.'),
          fix: tr('Configure 1–3 retries with backoff, and use repair runs for partial failures.'),
          nodeIds: [j.node.id],
          tags: ['orchestration'],
        }));
      }
    }
    return out;
  },
};

export const dataQualityRule: ValidationRule = {
  id: 'data-quality',
  title: tr('Data quality'),
  description: tr('Quality rules must be enforceable and their configuration valid.'),
  run({ graph, profile }) {
    const out: Finding[] = [];
    if (profile.dataQuality && graph.has('spark-compute')) {
      if (graph.has('data-quality')) {
        out.push(makeFinding('data-quality', 'present', 'passed', 'maintainability', {
          title: tr('Data-quality rules enforced'),
          what: tx`${graph.withCapability('data-quality').map((n) => n.label).join(', ')} enforce or monitor data quality.`,
          why: tr('Measurable quality builds trust in KPIs and catches upstream breakage early.'),
          tags: ['data-quality'],
        }));
      } else {
        out.push(makeFinding('data-quality', 'missing', 'warning', 'maintainability', {
          title: tr('No data-quality enforcement'),
          what: tr('The workload requires data quality, but no component enforces or monitors it.'),
          why: tr('Bad records silently flow into reports; nobody notices until a number is wrong in a meeting.'),
          fix: tr('Use Lakeflow Declarative Pipelines with expectations, or enable data quality monitoring in Unity Catalog.'),
          suggestedComponents: ['lakeflow-pipelines', 'unity-catalog'],
          tags: ['data-quality'],
        }));
      }
    }
    for (const p of graph.ofType('lakeflow-pipelines')) {
      if (p.props.serverless === false && p.props.expectations === true && p.props.edition !== 'advanced') {
        out.push(makeFinding('data-quality', `edition:${p.node.id}`, 'error', 'maintainability', {
          title: tr('Expectations need the Advanced edition'),
          what: tx`${p.label} uses expectations on classic compute with the ${p.props.edition} edition.`,
          why: tr('On classic compute, data-quality expectations are only available in the Advanced edition; the pipeline will not run as configured.'),
          fix: tr('Switch to the Advanced edition or to serverless pipelines.'),
          nodeIds: [p.node.id],
          tags: ['data-quality'],
        }));
      }
    }
    for (const d of graph.ofType('delta-lake')) {
      if (d.props.medallion === 'single' && graph.nodes.length > 4) {
        out.push(makeFinding('data-quality', `medallion:${d.node.id}`, 'recommendation', 'maintainability', {
          title: tr('Single-layer table design'),
          what: tr('All data lives in one layer.'),
          why: tr('Without a raw (bronze) layer you cannot replay history after a logic bug; without curated (gold) tables, every consumer re-implements business logic.'),
          fix: tr('Adopt at least bronze and gold layers.'),
          nodeIds: [d.node.id],
          tags: ['storage', 'maintainability'],
        }));
      }
    }
    return out;
  },
};

export const servingRule: ValidationRule = {
  id: 'serving',
  title: tr('Analytics serving'),
  description: tr('BI should read curated tables through a SQL endpoint built for concurrency.'),
  run({ graph, profile, price, arch }) {
    const out: Finding[] = [];
    const bi = graph.withCapability('bi');
    if (profile.selfServiceBI && graph.nodes.length >= 3 && !bi.length) {
      out.push(makeFinding('serving', 'no-bi', 'warning', 'maintainability', {
        title: tr('No reporting layer'),
        what: tr('The workload expects self-service analytics, but there is no BI tool.'),
        why: tr('Business value becomes visible through reporting; without it the platform has no consumers.'),
        fix: tr('Add Power BI connected to a Databricks SQL warehouse.'),
        suggestedComponents: ['power-bi', 'dbsql-warehouse'],
        tags: ['bi'],
      }));
    }
    for (const b of bi) {
      const feeders = graph.dataPredecessors(b.node.id);
      const fromSql = feeders.filter((f) => f.caps.has('sql-serving'));
      const fromCluster = feeders.filter((f) => f.def.type === 'databricks-compute');
      const fromLake = feeders.filter((f) => f.caps.has('lake-storage'));
      if (fromSql.length) {
        out.push(makeFinding('serving', `sql:${b.node.id}`, 'passed', 'scalability', {
          title: tx`${b.label} reads through a SQL endpoint`,
          what: tx`${b.label} queries ${fromSql.map((f) => f.label).join(', ')}.`,
          why: tr('SQL warehouses handle many concurrent BI queries efficiently and enforce governance per user.'),
          nodeIds: [b.node.id],
          tags: ['bi', 'serving'],
        }));
      }
      if (fromCluster.length) {
        out.push(makeFinding('serving', `cluster:${b.node.id}`, 'warning', 'cost', {
          title: tr('BI connected to an ETL cluster'),
          what: tx`${b.label} reads directly from ${fromCluster.map((f) => f.label).join(', ')}.`,
          why: tr('All-purpose/ETL clusters are slower for BI concurrency, must stay up for reports and cost more per query.'),
          fix: tr('Serve BI from a Databricks SQL warehouse instead.'),
          suggestedComponents: ['dbsql-warehouse'],
          nodeIds: [b.node.id, ...fromCluster.map((f) => f.node.id)],
          tags: ['bi', 'cost'],
        }));
      }
      if (fromLake.length) {
        out.push(makeFinding('serving', `lake:${b.node.id}`, 'warning', 'security', {
          title: tr('BI reads raw storage directly'),
          what: tx`${b.label} is connected straight to ${fromLake.map((f) => f.label).join(', ')}.`,
          why: tr('Direct file access bypasses Unity Catalog permissions, masks and lineage, and reads uncurated files.'),
          fix: tr('Expose curated Delta tables through a SQL warehouse.'),
          suggestedComponents: ['dbsql-warehouse'],
          nodeIds: [b.node.id],
          tags: ['bi', 'governance'],
        }));
      }
      if (b.def.type === 'power-bi' && b.props.licensing === 'pro') {
        const users = Number(b.props.creators) + Number(b.props.viewers);
        const pro = price('powerbi.pro');
        const f64 = 64 * price('fabric.cuHour') * arch.assumptions.hoursPerMonth;
        if (users * pro > f64 + Number(b.props.creators) * pro) {
          out.push(makeFinding('serving', `licensing:${b.node.id}`, 'recommendation', 'cost', {
            title: tr('Capacity licensing may be cheaper'),
            what: tx`${users} Pro licences cost more than an F64 capacity plus Pro licences for creators only.`,
            why: tr('From F64 upward, report viewers do not need individual Pro licences.'),
            fix: tr('Compare with Fabric F64 capacity licensing (reserved capacity lowers it further).'),
            nodeIds: [b.node.id],
            tags: ['bi', 'cost'],
          }));
        }
      }
    }
    for (const w of graph.ofType('dbsql-warehouse')) {
      const stop = Number(w.props.autoStopMinutes);
      if (stop === 0) {
        out.push(makeFinding('serving', `autostop:${w.node.id}`, 'warning', 'cost', {
          title: tr('SQL warehouse never stops'),
          what: tx`${w.label} has auto stop disabled.`,
          why: tr('An idle warehouse bills DBUs around the clock — a classic source of waste.'),
          fix: tr('Set auto stop to 5–15 minutes (serverless warehouses restart in seconds).'),
          nodeIds: [w.node.id],
          tags: ['cost', 'bi'],
        }));
      } else if (stop > 30) {
        out.push(makeFinding('serving', `autostop:${w.node.id}`, 'recommendation', 'cost', {
          title: tr('Long warehouse auto-stop'),
          what: tx`${w.label} stops after ${stop} idle minutes.`,
          why: tr('Idle time is billed; serverless warehouses start quickly enough for short auto-stop windows.'),
          fix: tr('Reduce auto stop to ≤ 15 minutes.'),
          nodeIds: [w.node.id],
          tags: ['cost'],
        }));
      }
      if (w.props.warehouseType === 'classic') {
        out.push(makeFinding('serving', `classic:${w.node.id}`, 'recommendation', 'scalability', {
          title: tr('Classic SQL warehouse'),
          what: tx`${w.label} is a classic warehouse.`,
          why: tr('Classic warehouses start slowly and miss serverless features such as intelligent workload management.'),
          fix: tr('Prefer serverless (or Pro if serverless is unavailable in your network model).'),
          nodeIds: [w.node.id],
          tags: ['bi', 'scalability'],
        }));
      }
    }
    return out;
  },
};

export const graphHygieneRule: ValidationRule = {
  id: 'graph-hygiene',
  title: tr('Design hygiene'),
  description: tr('Unconnected components, invalid connections and unjustified services add complexity without value.'),
  run({ graph, profile }) {
    const out: Finding[] = [];
    if (graph.nodes.length > 1) {
      for (const o of graph.orphans().filter((n) => n.def.category !== 'sources')) {
        // Shared platform services are often implicit; flag them gently.
        const implicit = ['governance', 'security', 'network', 'devops'].includes(o.def.category) || o.def.type === 'databricks-workspace';
        out.push(makeFinding('graph-hygiene', `orphan:${o.node.id}`, implicit ? 'recommendation' : 'warning', 'operations', {
          title: tx`${o.label} is not connected`,
          what: tx`${o.label} has no connections to the rest of the design.`,
          why: implicit
            ? tr('Platform services usually apply implicitly, but drawing the relationship makes responsibilities explicit for reviewers.')
            : tr('An unconnected component either does nothing or hides an undocumented dependency.'),
          fix: tx`Connect ${o.label} to the components it serves, or remove it.`,
          nodeIds: [o.node.id],
          tags: ['operations'],
          weight: implicit ? 0.5 : 1,
        }));
      }
    }
    for (const e of graph.edges) {
      if (!e.valid) {
        out.push(makeFinding('graph-hygiene', `edge:${e.edge.id}`, 'warning', 'maintainability', {
          title: tx`Unusual connection: ${e.source.label} → ${e.target.label}`,
          what: e.note ?? tr('This connection does not correspond to a supported data flow.'),
          why: tr('Invalid flows make the design misleading and are ignored when tracing data paths.'),
          fix: tr('Remove the connection or route data through an appropriate service.'),
          nodeIds: [e.source.node.id, e.target.node.id],
          tags: ['maintainability'],
        }));
      } else if (e.reversed) {
        out.push(makeFinding('graph-hygiene', `reversed:${e.edge.id}`, 'recommendation', 'maintainability', {
          title: tx`Arrow points against the data flow: ${e.source.label} → ${e.target.label}`,
          what: e.note ?? tr('The connection direction is opposite to the direction data flows.'),
          why: tr('Diagrams read left-to-right as data flow; reversed arrows confuse reviewers. The validator still treats it as the intended flow.'),
          fix: tr('Select the connection and use “Reverse direction”.'),
          nodeIds: [e.source.node.id, e.target.node.id],
          tags: ['maintainability'],
          weight: 0.5,
        }));
      }
    }
    if (graph.unknownNodes.length) {
      out.push(makeFinding('graph-hygiene', 'unknown', 'warning', 'maintainability', {
        title: tr('Unknown components ignored'),
        what: tx`${graph.unknownNodes.length} component(s) in this design are not in the catalogue: ${graph.unknownNodes.map((n) => n.type).join(', ')}.`,
        why: tr('Unknown components cannot be validated or costed.'),
        fix: tr('Remove them or replace them with supported components.'),
        nodeIds: graph.unknownNodes.map((n) => n.id),
        tags: ['maintainability'],
      }));
    }
    if (!profile.aiWorkloads) {
      const ai = graph.nodes.filter((n) => n.def.category === 'ai');
      const cosmos = graph.ofType('cosmos-db');
      const extra = [...ai, ...cosmos];
      if (extra.length) {
        out.push(makeFinding('graph-hygiene', 'unjustified', 'recommendation', 'operations', {
          title: tr('Components without a stated requirement'),
          what: tx`${extra.map((n) => n.label).join(', ')} ${extra.length > 1 ? tr('are') : tr('is')} not required by the workload as described.`,
          why: tr('Every service adds cost, security surface and operational load. Add it when a requirement justifies it.'),
          fix: tr('Remove it, or document the requirement it serves.'),
          nodeIds: extra.map((n) => n.node.id),
          tags: ['operations', 'cost'],
        }));
      }
    }
    const purview = graph.ofType('purview');
    if (purview.length && !profile.regulated && !graph.has('relational-store') && !graph.hasType('adf')) {
      out.push(makeFinding('graph-hygiene', 'purview', 'recommendation', 'operations', {
        title: tr('Purview may duplicate Unity Catalog here'),
        what: tr('The estate is Databricks-centric and not regulated, yet an enterprise catalogue is included.'),
        why: tr('Unity Catalog already provides discovery, lineage and access control for Databricks assets; a second catalogue adds always-on cost and synchronisation effort.'),
        fix: tr('Keep Purview only if non-Databricks systems must be catalogued centrally.'),
        nodeIds: purview.map((n) => n.node.id),
        tags: ['governance', 'operations'],
      }));
    }
    if (graph.nodes.length > 22) {
      out.push(makeFinding('graph-hygiene', 'size', 'recommendation', 'operations', {
        title: tr('Large design'),
        what: tx`${graph.nodes.length} components are modelled.`,
        why: tr('Each component must be secured, monitored and paid for. Large designs often hide redundancy.'),
        fix: tr('Check that every component maps to a requirement.'),
        tags: ['operations'],
      }));
    }
    return out;
  },
};

export const foundationRules: ValidationRule[] = [
  storageFoundationRule,
  ingestionPathsRule,
  streamingRule,
  orchestrationRule,
  dataQualityRule,
  servingRule,
  graphHygieneRule,
];
