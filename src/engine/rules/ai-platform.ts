/**
 * AI and application platform: Databricks Apps, AI/BI dashboards, AI Functions and Unity Gateway.
 * These checks are about identity (whose permissions apply), exposure and observability. None of
 * them claims that a gateway or guardrail removes prompt injection or data leakage.
 */
import type { Finding } from '../../types';
import { DOCS } from '../../data/docs';
import { escalate, makeFinding, type ValidationRule } from './types';

export const aiPlatformRule: ValidationRule = {
  id: 'ai-platform',
  title: 'AI and application platform',
  description: 'Checks whose permissions apps and dashboards use, how apps are exposed, where AI Functions run, and whether AI usage is observable.',
  run({ graph, profile }) {
    const out: Finding[] = [];
    const apps = graph.ofType('databricks-apps');
    const dashboards = graph.ofType('aibi-dashboards');
    const gateways = graph.ofType('unity-gateway');
    const workspaces = graph.ofType('databricks-workspace');
    const perUserData = profile.sensitiveData && graph.has('fine-grained-access');

    for (const w of graph.ofType('dbsql-warehouse').filter((n) => n.props.warehouseType === 'classic' && String(n.props.aiFunctions ?? 'none') !== 'none')) {
      out.push(makeFinding('ai-platform', `functions-classic:${w.node.id}`, 'error', 'requirements', {
        title: 'AI Functions on a Classic SQL warehouse',
        what: `${w.label} is a Classic warehouse, and its queries use AI Functions.`,
        why: 'AI Functions are not available on Classic SQL warehouses.',
        fix: 'Use a Pro or serverless warehouse for these queries.',
        nodeIds: [w.node.id], docs: [DOCS.aiFunctions], tags: ['ai', 'compute'],
      }));
    }

    if (apps.length && workspaces.some((w) => w.props.tier === 'standard')) {
      out.push(makeFinding('ai-platform', 'apps-tier', 'error', 'requirements', {
        title: 'Databricks Apps need a Premium workspace',
        what: 'The design has a Databricks app, but the workspace is on the Standard tier.',
        why: 'Apps, like Unity Catalog, require a Premium tier workspace.',
        fix: 'Set the workspace tier to Premium.',
        nodeIds: [...apps.map((a) => a.node.id), ...workspaces.map((w) => w.node.id)], docs: [DOCS.databricksApps], tags: ['apps'],
      }));
    }

    for (const a of apps) {
      if (perUserData && a.props.authorization !== 'user') {
        out.push(makeFinding('ai-platform', `app-identity:${a.node.id}`, 'warning', 'security', {
          title: `${a.label} shows every user the same data`,
          what: `${a.label} reads data as its own service principal, and the design relies on row filters or column masks for sensitive data.`,
          why: 'Unity Catalog evaluates filters and masks for the identity that runs the query. Every user of the app then sees whatever the app’s service principal can see.',
          fix: 'Use on-behalf-of-user authorization so the signed-in user’s permissions apply, or limit the service principal to data every app user may see.',
          nodeIds: [a.node.id], docs: [DOCS.appsAuth], tags: ['apps', 'identity', 'access'],
        }));
      }
      const privateWorkspace = workspaces.some((w) => w.props.publicNetworkAccess === 'disabled');
      if (privateWorkspace && a.props.privateIngress !== true) {
        out.push(makeFinding('ai-platform', `app-public:${a.node.id}`, 'warning', 'security', {
          title: `${a.label} is reachable from the internet`,
          what: `The workspace has public network access disabled, but ${a.label} is not limited to Private Link.`,
          why: 'An app has its own URL. Closing the workspace front end does not close the app’s.',
          fix: 'Turn on “Reached only through Private Link” and add conditional DNS forwarding for databricksapps.com, or restrict access with workspace IP access lists.',
          nodeIds: [a.node.id], docs: [DOCS.appsNetworking], tags: ['apps', 'network'],
        }));
      }
      if (a.props.purpose === 'agent' && profile.sensitiveData && !gateways.some((g) => g.props.guardrails === true)) {
        out.push(makeFinding('ai-platform', `app-guardrails:${a.node.id}`, 'recommendation', 'security', {
          title: `${a.label} has no guardrails on model calls`,
          what: `${a.label} is a chat or agent app over sensitive data, and no Unity Gateway guardrails are configured.`,
          why: 'Guardrails can block unsafe content, jailbreak attempts and sensitive data in prompts and answers. They reduce these risks; they do not remove prompt injection or data leakage, so access control on retrieved data still matters most.',
          fix: 'Put the model behind Unity Gateway with guardrails and rate limits, keep retrieval limited to what the user may read, and review samples of answers.',
          suggestedComponents: ['unity-gateway'], nodeIds: [a.node.id], docs: [DOCS.unityGateway], tags: ['ai', 'security'],
        }));
      }
    }

    for (const d of dashboards) {
      if (perUserData && d.props.sharing !== 'viewer') {
        out.push(makeFinding('ai-platform', `dashboard-sharing:${d.node.id}`, 'warning', 'security', {
          title: `${d.label} is shared with the publisher’s permissions`,
          what: `${d.label} lets viewers query data with the publisher’s permissions (the default), and the design relies on row filters or column masks.`,
          why: 'Filters and masks are evaluated for the publisher, so every viewer sees what the publisher sees.',
          fix: 'Publish with individual data permissions so each viewer’s own access applies.',
          nodeIds: [d.node.id], docs: [DOCS.dashboardSharing], tags: ['bi', 'access'],
        }));
      }
    }

    const usesAi = graph.has('llm') || graph.has('embedding-inference') || graph.has('ai-functions');
    if (usesAi && profile.production && !graph.has('ai-telemetry')) {
      out.push(makeFinding('ai-platform', 'telemetry', escalate(profile.regulated, 'recommendation', 'warning'), 'operations', {
        title: 'AI usage is not tracked',
        what: 'The design calls models in production, but nothing records token usage, latency or who made each call.',
        why: 'Token spend grows with every request. Without usage telemetry nobody can attribute cost, spot runaway callers or answer an audit question about AI use.',
        fix: 'Turn on Unity Gateway usage tracking (system.ai_gateway.usage) and tag requests by application.',
        suggestedComponents: ['unity-gateway'], docs: [DOCS.aiUsageTracking], tags: ['ai', 'monitoring', 'cost'],
      }));
    }

    for (const g of gateways.filter((n) => n.props.inferenceTables === true && profile.sensitiveData)) {
      out.push(makeFinding('ai-platform', `inference-tables:${g.node.id}`, 'recommendation', 'security', {
        title: 'Logged prompts and answers contain sensitive data',
        what: `${g.label} logs requests and responses to inference tables, and the workload handles sensitive data.`,
        why: 'Prompts often include retrieved passages and personal details. The log tables then hold the same data as the sources.',
        fix: 'Grant access to inference tables as narrowly as to the source data, and set a retention period for them.',
        nodeIds: [g.node.id], docs: [DOCS.unityGateway], tags: ['ai', 'governance'],
      }));
    }

    return out;
  },
};
