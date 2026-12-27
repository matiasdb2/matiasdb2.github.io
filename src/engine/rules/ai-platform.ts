/**
 * AI and application platform: Databricks Apps, AI/BI dashboards, AI Functions and Unity Gateway.
 * These checks are about identity (whose permissions apply), exposure and observability. None of
 * them claims that a gateway or guardrail removes prompt injection or data leakage.
 */
import type { Finding } from '../../types';
import { DOCS } from '../../data/docs';
import { escalate, makeFinding, type ValidationRule } from './types';
import { tr, tx } from '../../i18n/site';

export const aiPlatformRule: ValidationRule = {
  id: 'ai-platform',
  title: tr('AI and application platform'),
  description: tr('Checks whose permissions apps and dashboards use, how apps are exposed, where AI Functions run, and whether AI usage is observable.'),
  run({ graph, profile }) {
    const out: Finding[] = [];
    const apps = graph.ofType('databricks-apps');
    const dashboards = graph.ofType('aibi-dashboards');
    const gateways = graph.ofType('unity-gateway');
    const workspaces = graph.ofType('databricks-workspace');
    const perUserData = profile.sensitiveData && graph.has('fine-grained-access');

    for (const w of graph.ofType('dbsql-warehouse').filter((n) => n.props.warehouseType === 'classic' && String(n.props.aiFunctions ?? 'none') !== 'none')) {
      out.push(makeFinding('ai-platform', `functions-classic:${w.node.id}`, 'error', 'requirements', {
        title: tr('AI Functions on a Classic SQL warehouse'),
        what: tx`${w.label} is a Classic warehouse, and its queries use AI Functions.`,
        why: tr('AI Functions are not available on Classic SQL warehouses.'),
        fix: tr('Use a Pro or serverless warehouse for these queries.'),
        nodeIds: [w.node.id], docs: [DOCS.aiFunctions], tags: ['ai', 'compute'],
      }));
    }

    if (apps.length && workspaces.some((w) => w.props.tier === 'standard')) {
      out.push(makeFinding('ai-platform', 'apps-tier', 'error', 'requirements', {
        title: tr('Databricks Apps need a Premium workspace'),
        what: tr('The design has a Databricks app, but the workspace is on the Standard tier.'),
        why: tr('Apps, like Unity Catalog, require a Premium tier workspace.'),
        fix: tr('Set the workspace tier to Premium.'),
        nodeIds: [...apps.map((a) => a.node.id), ...workspaces.map((w) => w.node.id)], docs: [DOCS.databricksApps], tags: ['apps'],
      }));
    }

    for (const a of apps) {
      if (perUserData && a.props.authorization !== 'user') {
        out.push(makeFinding('ai-platform', `app-identity:${a.node.id}`, 'warning', 'security', {
          title: tx`${a.label} shows every user the same data`,
          what: tx`${a.label} reads data as its own service principal, and the design relies on row filters or column masks for sensitive data.`,
          why: tr('Unity Catalog evaluates filters and masks for the identity that runs the query. Every user of the app then sees whatever the app’s service principal can see.'),
          fix: tr('Use on-behalf-of-user authorization so the signed-in user’s permissions apply, or limit the service principal to data every app user may see.'),
          nodeIds: [a.node.id], docs: [DOCS.appsAuth], tags: ['apps', 'identity', 'access'],
        }));
      }
      const privateWorkspace = workspaces.some((w) => w.props.publicNetworkAccess === 'disabled');
      if (privateWorkspace && a.props.privateIngress !== true) {
        out.push(makeFinding('ai-platform', `app-public:${a.node.id}`, 'warning', 'security', {
          title: tx`${a.label} is reachable from the internet`,
          what: tx`The workspace has public network access disabled, but ${a.label} is not limited to Private Link.`,
          why: tr('An app has its own URL. Closing the workspace front end does not close the app’s.'),
          fix: tr('Turn on “Reached only through Private Link” and add conditional DNS forwarding for databricksapps.com, or restrict access with workspace IP access lists.'),
          nodeIds: [a.node.id], docs: [DOCS.appsNetworking], tags: ['apps', 'network'],
        }));
      }
      if (a.props.purpose === 'agent' && profile.sensitiveData && !gateways.some((g) => g.props.guardrails === true)) {
        out.push(makeFinding('ai-platform', `app-guardrails:${a.node.id}`, 'recommendation', 'security', {
          title: tx`${a.label} has no guardrails on model calls`,
          what: tx`${a.label} is a chat or agent app over sensitive data, and no Unity Gateway guardrails are configured.`,
          why: tr('Guardrails can block unsafe content, jailbreak attempts and sensitive data in prompts and answers. They reduce these risks; they do not remove prompt injection or data leakage, so access control on retrieved data still matters most.'),
          fix: tr('Put the model behind Unity Gateway with guardrails and rate limits, keep retrieval limited to what the user may read, and review samples of answers.'),
          suggestedComponents: ['unity-gateway'], nodeIds: [a.node.id], docs: [DOCS.unityGateway], tags: ['ai', 'security'],
        }));
      }
    }

    for (const d of dashboards) {
      if (perUserData && d.props.sharing !== 'viewer') {
        out.push(makeFinding('ai-platform', `dashboard-sharing:${d.node.id}`, 'warning', 'security', {
          title: tx`${d.label} is shared with the publisher’s permissions`,
          what: tx`${d.label} lets viewers query data with the publisher’s permissions (the default), and the design relies on row filters or column masks.`,
          why: tr('Filters and masks are evaluated for the publisher, so every viewer sees what the publisher sees.'),
          fix: tr('Publish with individual data permissions so each viewer’s own access applies.'),
          nodeIds: [d.node.id], docs: [DOCS.dashboardSharing], tags: ['bi', 'access'],
        }));
      }
    }

    const usesAi = graph.has('llm') || graph.has('embedding-inference') || graph.has('ai-functions');
    if (usesAi && profile.production && !graph.has('ai-telemetry')) {
      out.push(makeFinding('ai-platform', 'telemetry', escalate(profile.regulated, 'recommendation', 'warning'), 'operations', {
        title: tr('AI usage is not tracked'),
        what: tr('The design calls models in production, but nothing records token usage, latency or who made each call.'),
        why: tr('Token spend grows with every request. Without usage telemetry nobody can attribute cost, spot runaway callers or answer an audit question about AI use.'),
        fix: tr('Turn on Unity Gateway usage tracking (system.ai_gateway.usage) and tag requests by application.'),
        suggestedComponents: ['unity-gateway'], docs: [DOCS.aiUsageTracking], tags: ['ai', 'monitoring', 'cost'],
      }));
    }

    for (const g of gateways.filter((n) => n.props.inferenceTables === true && profile.sensitiveData)) {
      out.push(makeFinding('ai-platform', `inference-tables:${g.node.id}`, 'recommendation', 'security', {
        title: tr('Logged prompts and answers contain sensitive data'),
        what: tx`${g.label} logs requests and responses to inference tables, and the workload handles sensitive data.`,
        why: tr('Prompts often include retrieved passages and personal details. The log tables then hold the same data as the sources.'),
        fix: tr('Grant access to inference tables as narrowly as to the source data, and set a retention period for them.'),
        nodeIds: [g.node.id], docs: [DOCS.unityGateway], tags: ['ai', 'governance'],
      }));
    }

    return out;
  },
};
