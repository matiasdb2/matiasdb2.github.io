/** Cost, retention and compute-efficiency rules. */
import { DOCS } from '../../data/docs';
import type { Finding } from '../../types';
import { adlsMonthly } from '../cost-calculator';
import { formatUSD } from '../requirements';
import { makeFinding, type ValidationRule } from './types';
import { tr, tx } from '../../i18n/site';

// i18n: batch | streaming | mixed
export const budgetRule: ValidationRule = {
  id: 'budget',
  title: tr('Budget'),
  description: tr('The estimated run-rate must fit the scenario budget.'),
  run({ cost, graph }) {
    const out: Finding[] = [];
    if (cost.budget === null || !graph.nodes.length) return out;
    const u = cost.utilization ?? 0;
    const pct = Math.round(u * 100);
    const drivers = cost.topDrivers.map((d) => `${d.name} (${formatUSD(d.total)})`).join(', ');
    if (u > 1) {
      out.push(makeFinding('budget', 'over', 'error', 'cost', {
        title: tr('Estimated cost exceeds the budget'),
        what: tx`Estimated ${formatUSD(cost.total)}/month is ${pct}% of the ${formatUSD(cost.budget)} budget.`,
        why: tr('A design the organisation cannot afford will not be approved, or will be cut in ways that remove important controls.'),
        fix: tx`Start with the largest drivers: ${drivers}. Typical levers: jobs instead of all-purpose compute, autoscaling, fewer always-on hours, smaller non-production environments, lifecycle tiering.`,
        nodeIds: cost.topDrivers.map((d) => d.nodeId),
        tags: ['cost', 'budget'],
        weight: 2,
      }));
    } else if (u > 0.9) {
      out.push(makeFinding('budget', 'tight', 'warning', 'cost', {
        title: tr('Little budget headroom'),
        what: tx`Estimated cost is ${pct}% of budget.`,
        why: tr('Estimates are illustrative; real usage typically grows after go-live. Under 10% headroom leaves no room for growth.'),
        fix: tx`Review the largest drivers: ${drivers}.`,
        tags: ['cost', 'budget'],
      }));
    } else {
      out.push(makeFinding('budget', 'within', 'passed', 'cost', {
        title: tr('Within budget'),
        what: tx`Estimated cost is ${pct}% of the ${formatUSD(cost.budget)} budget.`,
        why: tr('Headroom absorbs growth and estimation error.'),
        tags: ['cost', 'budget'],
        weight: 2,
      }));
    }
    if (u <= 1 && cost.high > cost.budget) {
      const ranged = cost.components.filter((c) => c.high > c.total).sort((a, b) => (b.high - b.total) - (a.high - a.total)).slice(0, 3);
      out.push(makeFinding('budget', 'high-range', 'recommendation', 'cost', {
        title: tr('The high estimate exceeds the budget'),
        what: tx`The expected ${formatUSD(cost.total)}/month fits, but the high estimate of ${formatUSD(cost.high)}/month is over the ${formatUSD(cost.budget)} budget.`,
        why: tr('The high estimate assumes autoscaling reaches its maximum and usage volumes come in at double the entered values. Real usage often lands there after go-live.'),
        fix: tx`Check the components with the widest range${ranged.length ? `: ${ranged.map((c) => tx`${c.name} (up to ${formatUSD(c.high)})`).join(', ')}` : ''}. Lower the autoscaling maximum, or set an Azure budget alert on the subscription and a Databricks budget with alerts. Both notify; neither stops spending.`,
        nodeIds: ranged.map((c) => c.nodeId),
        tags: ['cost', 'budget'],
        docs: [DOCS.azureBudgets, DOCS.databricksBudgets],
      }));
    }
    return out;
  },
};

export const computeEfficiencyRule: ValidationRule = {
  id: 'compute-efficiency',
  title: tr('Compute efficiency'),
  description: tr('Compute type, scaling and runtime choices for classic Databricks compute.'),
  run({ graph, profile }) {
    const out: Finding[] = [];
    for (const c of graph.ofType('databricks-compute')) {
      const workload = String(c.props.workloadType);
      if (c.props.computeType === 'all-purpose' && workload !== 'ml' && profile.production) {
        out.push(makeFinding('compute-efficiency', `all-purpose:${c.node.id}`, 'warning', 'cost', {
          title: tr('Production pipelines on all-purpose compute'),
          what: tx`${c.label} runs ${tr(workload)} workloads on all-purpose (interactive) compute.`,
          why: tr('All-purpose DBUs cost roughly 1.8× jobs DBUs, and interactive clusters are shared with ad-hoc users — slower and less isolated.'),
          fix: tr('Run scheduled pipelines on jobs compute (or serverless); keep all-purpose for development.'),
          suggestedComponents: ['serverless-compute'],
          nodeIds: [c.node.id],
          tags: ['cost', 'processing'],
          weight: 1.5,
        }));
      }
      if (c.props.autoscaling !== true) {
        const peaks = profile.seasonalPeaks;
        out.push(makeFinding('compute-efficiency', `autoscale:${c.node.id}`, peaks ? 'warning' : 'recommendation', 'scalability', {
          title: peaks ? tr('Fixed-size cluster for a seasonal workload') : tr('Autoscaling disabled'),
          what: tx`${c.label} runs a fixed ${c.props.workers} workers.`,
          why: peaks
            ? tr('Seasonal peaks need more capacity for a few weeks; a fixed cluster either fails at peak or overpays all year.')
            : tr('Fixed clusters overpay during light stages and cannot absorb unexpected volume.'),
          fix: tr('Enable autoscaling, or move the workload to serverless compute.'),
          nodeIds: [c.node.id],
          tags: ['scalability', 'seasonal'],
        }));
      } else {
        out.push(makeFinding('compute-efficiency', `autoscale:${c.node.id}`, 'passed', 'scalability', {
          title: tx`${c.label} scales with load`,
          what: tr('Autoscaling adds and removes workers with demand.'),
          why: tr('Capacity follows workload instead of being sized for peak.'),
          nodeIds: [c.node.id],
          tags: ['scalability'],
        }));
      }
      if (c.props.runtime === '13.3') {
        out.push(makeFinding('compute-efficiency', `runtime:${c.node.id}`, 'recommendation', 'maintainability', {
          title: tr('Ageing Databricks Runtime'),
          what: tx`${c.label} uses 13.3 LTS.`,
          why: tr('Older runtimes reach end of support and miss performance and Unity Catalog improvements.'),
          fix: tr('Plan an upgrade to a current LTS runtime.'),
          nodeIds: [c.node.id],
          tags: ['maintainability'],
        }));
      }
      if (workload === 'batch' && Number(c.props.hoursPerDay) >= 20) {
        out.push(makeFinding('compute-efficiency', `always-on-batch:${c.node.id}`, 'recommendation', 'cost', {
          title: tr('Batch cluster running almost all day'),
          what: tx`${c.label} is a batch cluster estimated at ${c.props.hoursPerDay} hours/day.`,
          why: tr('Batch job clusters should terminate when work completes; near-24h usage suggests idle time or a misclassified streaming workload.'),
          fix: tr('Use job clusters that terminate after each run, or reclassify as streaming.'),
          nodeIds: [c.node.id],
          tags: ['cost'],
        }));
      }
    }
    if (profile.dailyBatchTB >= 1) {
      const spark = graph.withCapability('spark-compute');
      const classicOnly = spark.length > 0 && spark.every((n) => n.def.type === 'databricks-compute');
      const maxWorkers = Math.max(0, ...spark.filter((n) => n.def.type === 'databricks-compute').map((n) => Number(n.props.workers) || 0));
      if (classicOnly && maxWorkers <= 2) {
        out.push(makeFinding('compute-efficiency', 'batch-window', 'warning', 'scalability', {
          title: tr('Compute likely undersized for the batch window'),
          what: tx`~${profile.dailyBatchTB} TB/day must be processed, but the largest cluster has ${maxWorkers} worker(s).`,
          why: tr('Two workers rarely transform terabytes within a nightly window; jobs will overrun into business hours.'),
          fix: tr('Increase max workers (with autoscaling) or use serverless compute.'),
          tags: ['scalability', 'batch'],
        }));
      }
    }
    return out;
  },
};

export const retentionRule: ValidationRule = {
  id: 'retention',
  title: tr('Retention'),
  description: tr('Retention requirements, immutability and the cost of keeping data for years.'),
  run({ graph, profile, price }) {
    const out: Finding[] = [];
    const lakes = graph.withCapability('lake-storage');
    // Workload retention is the business/legal requirement; storage retention is how the
    // design implements it. Unset is not the same as 0 ("no requirement").
    const required = profile.retentionYears;
    const setLakes = lakes.filter((l) => typeof l.props.retentionYears === 'number');
    const years = (l: (typeof lakes)[number]) => Number(l.props.retentionYears);
    if (lakes.length && required === null && (profile.regulated || profile.auditability)) {
      out.push(makeFinding('retention', 'requirement-unset', 'unknown', 'maintainability', {
        title: tr('Retention requirement not stated'),
        what: tr('The workload is audited or regulated, but no retention period is stated.'),
        why: tr('Audit and regulatory obligations usually set how long records must be kept, and privacy law sets how soon they must go. Both decide the storage design.'),
        fix: tr('Set "Retention (years)" in the workload context; use 0 if there is genuinely no requirement.'),
        tags: ['retention'],
      }));
    }
    if (lakes.length && required !== null && required > 0) {
      if (!setLakes.length) {
        out.push(makeFinding('retention', 'storage-unset', 'unknown', 'maintainability', {
          title: tr('Storage retention not set'),
          what: tx`Data must be kept ${required} years, but no retention period is set on ${lakes.map((l) => l.label).join(', ')}.`,
          why: tr('Without a stated retention on storage, nobody can tell whether the requirement is met.'),
          fix: tx`Set the data retention on the storage node (at least ${required} years).`,
          nodeIds: lakes.map((l) => l.node.id),
          tags: ['retention'],
        }));
      } else {
        const ok = setLakes.some((l) => years(l) >= required);
        out.push(
          ok
            ? makeFinding('retention', 'period', 'passed', 'maintainability', {
                title: tx`${required}-year retention configured`,
                what: tr('Lake storage retention meets the requirement.'),
                why: tr('Retention requirements typically come from audit and regulatory obligations. Soft delete, versioning and Delta time travel are recovery windows and do not count towards it.'),
                tags: ['retention'],
              })
            : makeFinding('retention', 'period', 'warning', 'maintainability', {
                title: tr('Retention shorter than required'),
                what: tx`Data must be retained ${required} years; storage keeps it for ${Math.max(...setLakes.map(years))}. Records would be deleted early.`,
                why: tr('Deleting data before its retention period ends is a compliance breach and cannot be undone.'),
                fix: tx`Set retention to at least ${required} years on the storage holding the records (and keep bronze or snapshot data that long).`,
                nodeIds: setLakes.map((l) => l.node.id),
                evidence: [tx`Workload retention: ${required} years`, ...setLakes.map((l) => tx`${l.label}: ${years(l)} years`)],
                basis: 'requirement',
                tags: ['retention'],
                docs: [DOCS.blobDataProtection],
              }),
        );
        if (profile.regulated && !lakes.some((l) => l.props.immutability === true)) {
          out.push(makeFinding('retention', 'immutability', 'warning', 'security', {
            title: tr('Regulated records can be altered'),
            what: tr('No immutability (WORM) policy on lake storage.'),
            why: tr('Regulators expect retained records to be tamper-proof, not merely kept.'),
            fix: tr('Enable time-based immutability policies on the containers holding reported data.'),
            nodeIds: lakes.map((l) => l.node.id),
            tags: ['retention', 'compliance'],
          }));
        }
      }
    }
    if (required !== null) {
      for (const l of setLakes.filter((x) => years(x) > required)) {
        out.push(makeFinding('retention', `longer:${l.node.id}`, 'recommendation', 'cost', {
          title: tr('Storage keeps data longer than required'),
          what: required === 0
            ? tx`The workload states no retention requirement, but ${l.label} keeps data for ${years(l)} years.`
            : tx`The workload needs ${required} years, but ${l.label} keeps data for ${years(l)}.`,
          why: tr('Keeping data longer than needed adds storage cost and privacy risk: personal data kept past its purpose can breach deletion obligations. Sometimes it is intentional; then record why.'),
          fix: tr('Align the storage retention with the requirement, or update the requirement if the longer period is deliberate. Retention and deletion obligations can conflict and may need a policy or legal decision.'),
          nodeIds: [l.node.id],
          evidence: [tx`Workload retention: ${required} years`, tx`${l.label}: ${years(l)} years`],
          tags: ['retention', 'cost'],
        }));
      }
    }
    for (const l of setLakes) {
      if (years(l) >= 3 && l.props.lifecyclePolicy !== true) {
        const now = adlsMonthly(l.props, price).lines.reduce((s, x) => s + x.monthly, 0);
        const tiered = adlsMonthly({ ...l.props, lifecyclePolicy: true }, price).lines.reduce((s, x) => s + x.monthly, 0);
        const saving = now - tiered;
        if (saving > 1) {
          out.push(makeFinding('retention', `lifecycle:${l.node.id}`, 'recommendation', 'cost', {
            title: tr('Long retention in the Hot tier'),
            what: tx`${l.label} keeps ${l.props.retentionYears} years of data entirely in the Hot tier.`,
            why: tx`Most history is rarely read. Lifecycle tiering would save about ${formatUSD(saving)}/month in production alone (illustrative).`,
            fix: tr('Enable lifecycle rules (Hot → Cool → Cold) for data older than 30–90 days.'),
            nodeIds: [l.node.id],
            tags: ['retention', 'cost'],
          }));
        }
      }
    }
    for (const d of graph.ofType('delta-lake')) {
      if (Number(d.props.timeTravelDays) > 30) {
        out.push(makeFinding('retention', `timetravel:${d.node.id}`, 'recommendation', 'cost', {
          title: tr('Time travel used as retention'),
          what: tx`Delta time travel is kept for ${d.props.timeTravelDays} days.`,
          why: tr('Long time-travel windows keep every superseded file and block VACUUM. Time travel is for recovery, not archiving.'),
          fix: tr('Keep time travel short (7–30 days) and create explicit snapshots or historised (SCD) tables for long retention.'),
          nodeIds: [d.node.id],
          tags: ['retention', 'cost'],
        }));
      }
    }
    return out;
  },
};

export const costRules: ValidationRule[] = [budgetRule, computeEfficiencyRule, retentionRule];
