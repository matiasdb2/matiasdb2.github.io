/** Operational maturity rules: environments, CI/CD, monitoring. */
import type { Finding } from '../../types';
import { escalate, makeFinding, type ValidationRule } from './types';
import { summarizeEnvironments } from '../environments';

export const environmentsRule: ValidationRule = {
  id: 'environments',
  title: 'Environment separation',
  description: 'The number of environments must match the organisation’s needs, and isolation must be real.',
  run({ graph, profile, arch }) {
    const out: Finding[] = [];
    if (graph.nodes.length < 2) return out;
    // Every declared name counts, whatever it is called (uat, qa, staging, custom…).
    const envs = summarizeEnvironments(arch.settings.environments);
    const n = envs.count;
    const list = envs.names.join(', ') || 'none';
    if (n < profile.requiredEnvironments) {
      out.push(makeFinding('environments', 'count', escalate(profile.production && profile.requiredEnvironments >= 3, 'warning', 'error'), 'cicd', {
        title: 'Not enough environments',
        what: `${n} environment${n === 1 ? '' : 's'} declared (${list}); ${profile.requiredEnvironments} expected.`,
        why: 'Without separate development and test environments, changes are tested in production.',
        fix: 'Add the missing environments in the design settings. Their cost is estimated at the non-production sizing factor.',
        tags: ['environments'],
        weight: 1.5,
      }));
    } else {
      out.push(makeFinding('environments', 'count', 'passed', 'cicd', {
        title: 'Environments separated',
        what: `${n} environment${n === 1 ? '' : 's'} declared (${list}).`,
        why: 'Separate environments let changes be tested before they reach production.',
        tags: ['environments'],
      }));
    }
    if (envs.unrecognised.length) {
      const names = envs.unrecognised.map((e) => `"${e}"`).join(', ');
      out.push(makeFinding('environments', 'unrecognised', 'recommendation', 'cicd', {
        title: `Environment role not recognised: ${envs.unrecognised.join(', ')}`,
        what: `${names} ${envs.unrecognised.length === 1 ? 'is' : 'are'} counted as ${envs.unrecognised.length === 1 ? 'an environment' : 'environments'}, but the role (development, pre-production or production) cannot be inferred from the name.`,
        why: 'Role names tell reviewers which environment gates releases. Recognised: dev/development; test, uat, qa, staging, stage, preprod, sit; prod/production/prd.',
        fix: 'Rename it to a recognised name if it has one of these roles. Otherwise no change is needed: it is still counted and costed as non-production.',
        tags: ['environments'],
        weight: 0.25,
      }));
    }
    if (!envs.hasProduction) {
      out.push(makeFinding('environments', 'no-prod', 'recommendation', 'cicd', {
        title: 'No production environment declared',
        what: 'None of the declared environments is production (prod, production or prd).',
        why: 'Cost and validation assume one environment is production.',
        fix: 'Include prod in the environment settings.',
        tags: ['environments'],
      }));
    }
    if (n > 1 && !graph.has('ci-cd')) {
      out.push(makeFinding('environments', 'manual-promotion', 'warning', 'cicd', {
        title: 'Manual promotion between environments',
        what: `${n} environments, but no CI/CD pipeline promotes changes between them.`,
        why: 'Manual promotion causes drift: test no longer matches production, and nobody knows what is deployed where.',
        fix: 'Add Azure DevOps Pipelines and deploy Databricks workloads with Declarative Automation Bundles.',
        suggestedComponents: ['devops-pipelines', 'asset-bundles'],
        tags: ['cicd', 'environments'],
      }));
    }
    for (const w of graph.ofType('databricks-workspace')) {
      if (n >= 3 && w.props.workspaceStrategy === 'shared' && (profile.regulated || profile.sensitiveData)) {
        out.push(makeFinding('environments', `shared-ws:${w.node.id}`, 'warning', 'security', {
          title: 'Production shares a workspace with development',
          what: `${w.label} hosts all environments, isolated only by catalogs.`,
          why: 'A shared workspace shares compute policies, admins and network perimeter — weak isolation for sensitive production data.',
          fix: 'Use a dedicated production workspace.',
          nodeIds: [w.node.id],
          tags: ['environments', 'separation-of-duties'],
        }));
      }
    }
    for (const u of graph.ofType('unity-catalog')) {
      if (n > 1 && u.props.catalogStrategy === 'single') {
        out.push(makeFinding('environments', `catalog:${u.node.id}`, 'recommendation', 'maintainability', {
          title: 'One catalog for all environments',
          what: 'Development and production tables share a catalog.',
          why: 'Separate catalogs (or catalog bindings per workspace) prevent dev jobs from writing to production tables.',
          fix: 'Use a catalog per environment, bound to the matching workspace.',
          nodeIds: [u.node.id],
          tags: ['environments', 'governance'],
        }));
      }
    }
    return out;
  },
};

export const cicdRule: ValidationRule = {
  id: 'cicd',
  title: 'CI/CD and deployment',
  description: 'Production changes should be versioned, reviewed, tested and deployed automatically.',
  run({ graph, profile }) {
    const out: Finding[] = [];
    if (graph.nodes.length < 3) return out;
    const hasDatabricks = graph.has('databricks-workspace');
    if (!graph.has('source-control')) {
      out.push(makeFinding('cicd', 'no-git', escalate(profile.production, 'recommendation', 'warning'), 'cicd', {
        title: 'No deployment strategy for production',
        what: 'There is no source control or deployment pipeline in the design.',
        why: 'Without version control and automated deployment, changes are unreviewed, irreproducible and untraceable.',
        fix: 'Add Azure DevOps Repos and Pipelines; deploy Databricks workloads with Declarative Automation Bundles.',
        suggestedComponents: ['devops-repos', 'devops-pipelines', 'asset-bundles'],
        tags: ['cicd'],
        weight: 1.5,
      }));
      return out;
    }
    out.push(makeFinding('cicd', 'git', 'passed', 'cicd', {
      title: 'Code is version-controlled',
      what: 'Source control is part of the design.',
      why: 'Versioning enables review, rollback and reproducibility.',
      tags: ['cicd'],
    }));
    if (graph.has('ci-cd')) {
      out.push(makeFinding('cicd', 'pipelines', 'passed', 'cicd', {
        title: 'Automated deployment pipeline',
        what: 'CI/CD pipelines deploy changes.',
        why: 'Automated deployments are repeatable and leave an audit trail.',
        tags: ['cicd'],
      }));
    }
    if (hasDatabricks && graph.has('ci-cd') && !graph.has('databricks-deployment')) {
      out.push(makeFinding('cicd', 'bundles', 'recommendation', 'cicd', {
        title: 'Databricks workloads are not packaged for deployment',
        what: 'Pipelines exist, but Databricks jobs and pipelines have no deployable definition.',
        why: 'Jobs created in the UI drift between environments and cannot be reviewed.',
        fix: 'Define jobs and pipelines in Declarative Automation Bundles with dev/test/prod targets.',
        suggestedComponents: ['asset-bundles'],
        tags: ['cicd'],
      }));
    } else if (graph.has('databricks-deployment')) {
      out.push(makeFinding('cicd', 'bundles', 'passed', 'cicd', {
        title: 'Databricks workloads deployed as code',
        what: 'Declarative Automation Bundles package jobs and pipelines per target.',
        why: 'Every environment receives the same, reviewed definition.',
        tags: ['cicd'],
      }));
    }
    if (!graph.has('infrastructure-as-code') && profile.requiredEnvironments >= 2) {
      out.push(makeFinding('cicd', 'iac', 'recommendation', 'cicd', {
        title: 'Infrastructure is not codified',
        what: 'Workspaces, storage and networking are not provisioned from code.',
        why: 'Hand-built environments diverge; rebuilding after an incident becomes guesswork.',
        fix: 'Provision Azure resources with Terraform (or Bicep) from the pipeline.',
        suggestedComponents: ['terraform'],
        tags: ['iac', 'cicd'],
        weight: 0.75,
      }));
    }
    for (const p of graph.ofType('devops-pipelines')) {
      if (p.props.approvalGates === false && profile.production) {
        out.push(makeFinding('cicd', `approvals:${p.node.id}`, escalate(profile.separationOfDuties, 'warning', 'error'), 'cicd', {
          title: 'Production deployments without approval',
          what: `${p.label} deploys to production without an approval gate.`,
          why: 'A single developer can push unreviewed changes to production — a separation-of-duties violation in regulated settings.',
          fix: 'Add an approval check on the production environment, approved by someone other than the author.',
          nodeIds: [p.node.id],
          tags: ['cicd', 'separation-of-duties', 'change-management'],
        }));
      }
      if (p.props.automatedTests === false) {
        out.push(makeFinding('cicd', `tests:${p.node.id}`, 'recommendation', 'cicd', {
          title: 'No automated tests in CI',
          what: 'The pipeline deploys without running tests.',
          why: 'Untested transformations are the main source of silent data errors.',
          fix: 'Run unit tests (pytest) and bundle validation on every pull request.',
          nodeIds: [p.node.id],
          tags: ['cicd'],
        }));
      }
    }
    for (const r of graph.ofType('devops-repos')) {
      if (r.props.branchPolicies === false) {
        out.push(makeFinding('cicd', `branch:${r.node.id}`, escalate(profile.separationOfDuties, 'recommendation', 'warning'), 'cicd', {
          title: 'No pull-request review on main',
          what: 'Branch policies are disabled.',
          why: 'Four-eyes review is the cheapest quality and compliance control available.',
          fix: 'Require at least one reviewer and a passing build on main.',
          nodeIds: [r.node.id],
          tags: ['cicd', 'separation-of-duties'],
        }));
      }
    }
    for (const b of graph.ofType('asset-bundles')) {
      if (b.props.runAsServicePrincipal === false && profile.production) {
        out.push(makeFinding('cicd', `bundle-runas:${b.node.id}`, 'warning', 'security', {
          title: 'Production bundle runs as a user',
          what: 'The production target does not run as a service principal.',
          why: 'Production workloads owned by people break when they leave and carry their personal permissions.',
          fix: 'Set run_as to a service principal for the prod target.',
          nodeIds: [b.node.id],
          tags: ['cicd', 'identity'],
        }));
      }
    }
    return out;
  },
};

export const monitoringRule: ValidationRule = {
  id: 'monitoring',
  title: 'Monitoring and alerting',
  description: 'Production platforms need telemetry and alerts that reach someone.',
  run({ graph, profile }) {
    const out: Finding[] = [];
    if (graph.nodes.length < 3 || !profile.production) return out;
    if (!graph.has('monitoring')) {
      out.push(makeFinding('monitoring', 'missing', 'warning', 'operations', {
        title: 'No monitoring',
        what: 'There is no central place for logs and metrics.',
        why: 'Failures, throttling and slowdowns go unnoticed until business users report wrong or missing data.',
        fix: 'Add Azure Monitor with diagnostic settings on Databricks, ADF, Event Hubs and storage.',
        suggestedComponents: ['azure-monitor'],
        tags: ['monitoring'],
        weight: 1.5,
      }));
    } else {
      out.push(makeFinding('monitoring', 'present', 'passed', 'operations', {
        title: 'Platform telemetry collected',
        what: 'Logs and metrics flow into Azure Monitor.',
        why: 'Telemetry is the basis for alerting and troubleshooting.',
        tags: ['monitoring'],
      }));
    }
    if (!graph.has('alerting')) {
      out.push(makeFinding('monitoring', 'no-alerts', 'warning', 'operations', {
        title: 'No alerting',
        what: 'Nothing notifies the team when pipelines fail or lag.',
        why: 'Monitoring without alerts is a dashboard nobody looks at during an incident.',
        fix: 'Define alert rules in Azure Monitor and failure notifications on Lakeflow Jobs.',
        suggestedComponents: ['azure-monitor', 'lakeflow-jobs'],
        tags: ['monitoring'],
      }));
    } else {
      out.push(makeFinding('monitoring', 'alerts', 'passed', 'operations', {
        title: 'Failures raise alerts',
        what: `${graph.withCapability('alerting').map((n) => n.label).join(', ')} notify on failures.`,
        why: 'Alerts shorten time-to-detect.',
        tags: ['monitoring'],
      }));
    }
    for (const m of graph.ofType('azure-monitor')) {
      // Telemetry path: resource → diagnostic setting → workspace → alert → owner.
      const senders = graph.edges.filter((e) => e.target.node.id === m.node.id && e.source.def.category !== 'network').map((e) => e.source);
      if (m.props.diagnosticSettings === false) {
        out.push(makeFinding('monitoring', `diagnostics:${m.node.id}`, profile.production ? 'warning' : 'recommendation', 'operations', {
          title: 'Logs are not routed to the workspace',
          what: `${m.label} has no diagnostic settings, so resource and audit logs never reach Log Analytics.`,
          why: 'A Log Analytics workspace only holds what diagnostic settings send it. Without them, there is nothing to query or alert on.',
          fix: 'Create diagnostic settings on each resource (Databricks, ADLS, Data Factory, Key Vault…) sending to this workspace, ideally enforced by Azure Policy.',
          nodeIds: [m.node.id], tags: ['monitoring'],
        }));
      } else if (!senders.length && profile.production) {
        out.push(makeFinding('monitoring', `senders:${m.node.id}`, 'recommendation', 'operations', {
          title: 'No resource sends telemetry here',
          what: `Nothing in the design is connected to ${m.label}.`,
          why: 'A monitoring node on its own does not prove that data is arriving. The path from each resource is what matters.',
          fix: `Connect the resources whose logs and metrics go to ${m.label} (Databricks, Data Factory, storage, Key Vault).`,
          nodeIds: [m.node.id], tags: ['monitoring'],
        }));
      }
      if (Number(m.props.alertRules) > 0 && m.props.alertRoute === 'none') {
        out.push(makeFinding('monitoring', `route:${m.node.id}`, 'warning', 'operations', {
          title: 'Alerts notify nobody',
          what: `${m.label} has ${String(m.props.alertRules)} alert rules but no action group.`,
          why: 'Alerts that only appear in the portal are seen after the incident, not during it.',
          fix: 'Add an action group that routes alerts to the team that owns the fix.',
          nodeIds: [m.node.id], tags: ['monitoring'],
        }));
      }
      if (profile.auditability && Number(m.props.retentionDays) < 365) {
        out.push(makeFinding('monitoring', `retention:${m.node.id}`, 'recommendation', 'security', {
          title: 'Short log retention for an audited workload',
          what: `Logs are retained ${m.props.retentionDays} days.`,
          why: 'Investigations and audits often look back more than a year.',
          fix: 'Retain audit-relevant tables ≥ 1 year (or archive them to storage).',
          nodeIds: [m.node.id],
          tags: ['audit', 'monitoring'],
        }));
      }
    }
    return out;
  },
};

export const operationsRules: ValidationRule[] = [environmentsRule, cicdRule, monitoringRule];
