/**
 * Governance and security rules: catalog, lineage, audit, identity, secrets, network.
 * Severity escalates with the workload profile (production, sensitive, regulated).
 */
import type { Finding } from '../../types';
import { escalate, makeFinding, type ValidationRule } from './types';

export const governanceRule: ValidationRule = {
  id: 'governance',
  title: 'Data governance',
  description: 'Databricks workloads need Unity Catalog; sensitive and regulated data need lineage, audit and fine-grained controls.',
  run({ graph, profile }) {
    const out: Finding[] = [];
    const databricks = graph.nodes.filter((n) => n.def.vendor === 'databricks' && n.def.type !== 'delta-lake');
    const uc = graph.ofType('unity-catalog');
    if (databricks.length) {
      if (uc.length) {
        out.push(makeFinding('governance', 'catalog', 'passed', 'security', {
          title: 'Unity Catalog governs Databricks assets',
          what: 'Permissions, ownership and discovery are centralised in Unity Catalog.',
          why: 'Central governance makes access reviewable and consistent across workspaces.',
          tags: ['governance'],
          weight: 2,
        }));
      } else {
        out.push(makeFinding('governance', 'catalog-missing', escalate(profile.production, 'warning', 'error'), 'security', {
          title: profile.production ? 'Production workloads without governance' : 'No data governance layer',
          what: 'Databricks processes data, but no governance layer controls who can access which tables and files.',
          why: 'Without Unity Catalog, permissions live per workspace (legacy Hive metastore), there is no lineage, no audit of data access and no fine-grained controls. Serverless compute and Lakeflow Connect also require it.',
          fix: 'Add Unity Catalog, attach the workspace to a metastore and grant access to Entra ID groups.',
          suggestedComponents: ['unity-catalog'],
          nodeIds: databricks.map((n) => n.node.id),
          tags: ['governance', 'access'],
          weight: 2,
        }));
      }
    }
    if (uc.length) {
      const standard = graph.ofType('databricks-workspace').filter((w) => w.props.tier === 'standard');
      if (standard.length) {
        out.push(makeFinding('governance', 'tier', 'error', 'security', {
          title: 'Unity Catalog requires a Premium workspace',
          what: `${standard.map((w) => w.label).join(', ')} ${standard.length > 1 ? 'use' : 'uses'} the Standard tier.`,
          why: 'Standard-tier workspaces cannot be attached to Unity Catalog and lack access controls.',
          fix: 'Use the Premium tier.',
          nodeIds: standard.map((w) => w.node.id),
          tags: ['governance'],
        }));
      }
      const noIso = graph.ofType('databricks-compute').filter((c) => c.props.accessMode === 'no-isolation');
      if (noIso.length) {
        out.push(makeFinding('governance', 'access-mode', 'error', 'security', {
          title: 'Clusters bypass Unity Catalog',
          what: `${noIso.map((c) => c.label).join(', ')} use "No isolation shared" access mode.`,
          why: 'No-isolation clusters cannot enforce Unity Catalog permissions — any user on the cluster can read what the cluster can read.',
          fix: 'Use standard (shared) or dedicated (single user) access mode.',
          nodeIds: noIso.map((c) => c.node.id),
          tags: ['governance', 'access'],
        }));
      }
      for (const u of uc) {
        if (u.props.groupBasedGrants === false) {
          out.push(makeFinding('governance', `groups:${u.node.id}`, escalate(profile.separationOfDuties, 'warning', 'error'), 'security', {
            title: 'Grants assigned to individual users',
            what: 'Unity Catalog privileges are granted to individuals rather than groups.',
            why: 'Individual grants are impossible to review at scale and survive role changes — a common audit finding.',
            fix: 'Grant to Entra ID groups provisioned via SCIM.',
            nodeIds: [u.node.id],
            tags: ['governance', 'access', 'separation-of-duties'],
          }));
        }
      }
    }
    if (profile.lineage || profile.regulated) {
      out.push(
        graph.has('lineage')
          ? makeFinding('governance', 'lineage', 'passed', 'security', {
              title: 'Lineage captured automatically',
              what: `${graph.withCapability('lineage').map((n) => n.label).join(', ')} capture lineage.`,
              why: 'Lineage answers “where does this number come from?” and supports impact analysis.',
              tags: ['lineage'],
            })
          : makeFinding('governance', 'lineage-missing', escalate(profile.regulated, 'warning', 'error'), 'security', {
              title: 'No data lineage',
              what: 'The workload requires lineage, but it is not captured.',
              why: 'Without lineage, impact analysis and regulatory explanations rely on tribal knowledge.',
              fix: 'Enable lineage system tables in Unity Catalog (and Purview for non-Databricks systems if needed).',
              suggestedComponents: ['unity-catalog', 'purview'],
              tags: ['lineage', 'governance'],
            }),
      );
    }
    if (profile.sensitiveData) {
      out.push(
        graph.has('fine-grained-access')
          ? makeFinding('governance', 'fga', 'passed', 'security', {
              title: 'Fine-grained access on sensitive data',
              what: 'Row filters and/or column masks restrict sensitive data.',
              why: 'Most users need the table, not every column or row in clear text.',
              tags: ['pii', 'access'],
            })
          : makeFinding('governance', 'fga-missing', escalate(profile.regulated, 'warning', 'error'), 'security', {
              title: 'Sensitive data without row/column controls',
              what: 'The workload handles sensitive data, but no row filters or column masks are configured.',
              why: 'Table-level grants force a choice between over-sharing PII and creating masked copies of data.',
              fix: 'Enable row filters and column masks in Unity Catalog.',
              suggestedComponents: ['unity-catalog'],
              tags: ['pii', 'access', 'governance'],
              weight: 1.5,
            }),
      );
    }
    if (profile.auditability) {
      out.push(
        graph.has('audit')
          ? makeFinding('governance', 'audit', 'passed', 'security', {
              title: 'Access is audited',
              what: `${graph.withCapability('audit').map((n) => n.label).join(', ')} record data access and administrative actions.`,
              why: 'Audit logs are the evidence regulators and security teams ask for.',
              tags: ['audit'],
            })
          : makeFinding('governance', 'audit-missing', 'error', 'security', {
              title: 'No audit trail',
              what: 'The workload must be auditable, but no audit logging is configured.',
              why: 'You cannot demonstrate who accessed sensitive data.',
              fix: 'Enable Unity Catalog audit system tables and route diagnostic logs to Azure Monitor.',
              suggestedComponents: ['unity-catalog', 'azure-monitor'],
              tags: ['audit'],
              weight: 1.5,
            }),
      );
    }
    for (const p of graph.ofType('purview')) {
      if (!uc.length && databricks.length) {
        out.push(makeFinding('governance', `purview-only:${p.node.id}`, 'warning', 'security', {
          title: 'Purview does not enforce Databricks access',
          what: 'Purview is present, but Unity Catalog is not.',
          why: 'Purview catalogues and classifies; enforcement inside Databricks is done by Unity Catalog.',
          fix: 'Add Unity Catalog and let Purview scan it.',
          suggestedComponents: ['unity-catalog'],
          nodeIds: [p.node.id],
          tags: ['governance'],
        }));
      }
    }
    return out;
  },
};

export const identityRule: ValidationRule = {
  id: 'identity',
  title: 'Identity and access management',
  description: 'Authentication, group provisioning, workload identities and privileged access.',
  run({ graph, profile }) {
    const out: Finding[] = [];
    if (graph.nodes.length < 2) return out;
    const entra = graph.ofType('entra-id');
    if (!entra.length) {
      out.push(makeFinding('identity', 'missing', escalate(profile.sensitiveData, 'warning', 'error'), 'security', {
        title: 'Identity strategy not defined',
        what: 'The design does not show how users and workloads authenticate.',
        why: 'Every access decision — Unity Catalog grants, storage RBAC, Power BI — resolves to an identity. Without SSO and groups, access is managed by hand and drifts.',
        fix: 'Add Microsoft Entra ID with SCIM group provisioning into Databricks and managed identities for automation.',
        suggestedComponents: ['entra-id'],
        tags: ['identity', 'access'],
        weight: 1.5,
      }));
      return out;
    }
    out.push(makeFinding('identity', 'present', 'passed', 'security', {
      title: 'Centralised identity with Entra ID',
      what: 'Users and workloads authenticate with Microsoft Entra ID.',
      why: 'Central identity enables SSO, MFA and group-based access.',
      tags: ['identity'],
    }));
    for (const e of entra) {
      if (e.props.scimProvisioning === false) {
        out.push(makeFinding('identity', `scim:${e.node.id}`, 'recommendation', 'security', {
          title: 'Groups are not provisioned automatically',
          what: 'Group membership is not synchronised into Databricks.',
          why: 'Manually maintained groups drift from HR reality; leavers keep access.',
          fix: 'Enable automatic identity management / SCIM provisioning.',
          nodeIds: [e.node.id],
          tags: ['identity'],
        }));
      }
      if (e.props.managedIdentities === false) {
        out.push(makeFinding('identity', `mi:${e.node.id}`, 'warning', 'security', {
          title: 'Automation runs on personal or secret-based identities',
          what: 'Managed identities and service principals are not used for automation.',
          why: 'Jobs tied to people break when they leave; secrets in pipelines leak and expire.',
          fix: 'Use managed identities (ADF, Access Connector) and service principals (jobs, CI/CD).',
          nodeIds: [e.node.id],
          tags: ['identity', 'secrets'],
        }));
      }
      if (profile.separationOfDuties && e.props.pim !== true) {
        out.push(makeFinding('identity', `pim:${e.node.id}`, 'warning', 'security', {
          title: 'Standing admin privileges',
          what: 'Privileged Identity Management is not used for administrative roles.',
          why: 'Permanent admin rights undermine separation of duties and enlarge the blast radius of a compromised account.',
          fix: 'Enable PIM for workspace, metastore and subscription admin roles.',
          nodeIds: [e.node.id],
          tags: ['separation-of-duties', 'identity'],
        }));
      }
      if (profile.production && e.props.conditionalAccess === false) {
        out.push(makeFinding('identity', `ca:${e.node.id}`, 'warning', 'security', {
          title: 'No conditional access / MFA',
          what: 'Interactive access is not protected by conditional access policies.',
          why: 'Password-only access to production data platforms is a common breach path.',
          fix: 'Require MFA and compliant devices for Databricks and Power BI.',
          nodeIds: [e.node.id],
          tags: ['identity'],
        }));
      }
    }
    for (const j of graph.ofType('lakeflow-jobs')) {
      if (profile.production && j.props.runAsServicePrincipal === false) {
        out.push(makeFinding('identity', `runas:${j.node.id}`, 'warning', 'security', {
          title: 'Production jobs run as a person',
          what: `${j.label} does not run as a service principal.`,
          why: 'Jobs inherit the owner’s broad permissions and fail when the person leaves.',
          fix: 'Set run-as to a service principal with least privilege.',
          nodeIds: [j.node.id],
          tags: ['identity', 'separation-of-duties'],
        }));
      }
    }
    return out;
  },
};

const CREDENTIAL_CONSUMERS = ['adf', 'lakeflow-connect', 'azure-functions', 'databricks-compute', 'serverless-compute', 'azure-openai'];

export const secretsRule: ValidationRule = {
  id: 'secrets',
  title: 'Secrets management',
  description: 'Credentials for sources and services must live outside code.',
  run({ graph, profile }) {
    const out: Finding[] = [];
    const consumers = graph.nodes.filter((n) => CREDENTIAL_CONSUMERS.includes(n.def.type));
    if (!consumers.length) return out;
    const vaults = graph.ofType('key-vault');
    if (!vaults.length) {
      out.push(makeFinding('secrets', 'missing', escalate(profile.sensitiveData, 'warning', 'error'), 'security', {
        title: 'No secret store',
        what: `${consumers.map((n) => n.label).join(', ')} typically need credentials, but no secret store is in the design.`,
        why: 'Credentials end up in notebooks, pipeline JSON or Git history, cannot be rotated and leak easily.',
        fix: 'Add Azure Key Vault; use Key Vault-backed secret scopes in Databricks and Key Vault linked services in ADF. Prefer managed identities where possible.',
        suggestedComponents: ['key-vault'],
        nodeIds: consumers.map((n) => n.node.id),
        tags: ['secrets'],
      }));
      return out;
    }
    out.push(makeFinding('secrets', 'present', 'passed', 'security', {
      title: 'Secrets stored in Key Vault',
      what: 'Credentials are kept in Azure Key Vault rather than in code.',
      why: 'Central secrets enable rotation and access auditing.',
      tags: ['secrets'],
    }));
    for (const v of vaults) {
      if (v.props.purgeProtection === false) {
        out.push(makeFinding('secrets', `purge:${v.node.id}`, escalate(profile.regulated, 'recommendation', 'warning'), 'security', {
          title: 'Key Vault without purge protection',
          what: `${v.label} can be permanently deleted immediately.`,
          why: 'Accidental or malicious deletion of keys used for encryption can make data unrecoverable.',
          fix: 'Enable soft delete with purge protection.',
          nodeIds: [v.node.id],
          tags: ['secrets', 'encryption'],
        }));
      }
    }
    return out;
  },
};

export const networkRule: ValidationRule = {
  id: 'network',
  title: 'Network security',
  description: 'Sensitive platforms need private connectivity; private connectivity changes how BI and CI/CD reach services.',
  run({ graph, profile }) {
    const out: Finding[] = [];
    if (graph.nodes.length < 2) return out;
    const workspaces = graph.ofType('databricks-workspace');
    const privateLink = graph.ofType('private-link');
    const sensitive = profile.sensitiveData || profile.regulated;
    const hardenedWorkspace = (w: (typeof workspaces)[number]) => w.props.vnetInjection === true && w.props.secureClusterConnectivity === true;

    if (sensitive) {
      if (!privateLink.length) {
        out.push(makeFinding('network', 'private-missing', escalate(profile.regulated, 'warning', 'error'), 'security', {
          title: 'Data services exposed on public endpoints',
          what: 'Sensitive data is stored and processed on services reachable from the internet.',
          why: 'Even with authentication, public endpoints enlarge the attack surface and enable exfiltration paths that many security policies forbid.',
          fix: 'Add private endpoints (Private Link) for ADLS, Key Vault and the Databricks workspace, then disable public network access.',
          suggestedComponents: ['private-link'],
          tags: ['network'],
          weight: 1.5,
        }));
      } else {
        out.push(makeFinding('network', 'private', 'passed', 'security', {
          title: 'Private connectivity in place',
          what: 'Private endpoints keep data traffic on the Microsoft backbone and the corporate network.',
          why: 'Removes public attack surface for data services.',
          tags: ['network'],
        }));
      }
      for (const w of workspaces) {
        if (!hardenedWorkspace(w)) {
          out.push(makeFinding('network', `ws:${w.node.id}`, escalate(profile.regulated, 'recommendation', 'warning'), 'security', {
            title: 'Workspace compute not in your network',
            what: `${w.label} does not use VNet injection with secure cluster connectivity.`,
            why: 'Classic compute then runs in a Databricks-managed VNet, and you cannot control egress or route to on-prem sources.',
            fix: 'Enable VNet injection and secure cluster connectivity (no public IP). Note: this is chosen when the workspace is created.',
            nodeIds: [w.node.id],
            tags: ['network'],
          }));
        }
        if (profile.regulated && w.props.publicNetworkAccess !== 'disabled') {
          out.push(makeFinding('network', `public:${w.node.id}`, 'warning', 'security', {
            title: 'Workspace reachable from the internet',
            what: `${w.label} allows public network access to its UI and APIs.`,
            why: 'Regulated environments usually require front-end Private Link with public access disabled.',
            fix: 'Configure front-end Private Link and disable public network access.',
            nodeIds: [w.node.id],
            tags: ['network'],
          }));
        }
      }
    } else if (!privateLink.length && graph.has('lake-storage') && profile.production) {
      out.push(makeFinding('network', 'private-optional', 'recommendation', 'security', {
        title: 'Consider private endpoints',
        what: 'Storage and Databricks use public endpoints.',
        why: 'For non-sensitive data this can be acceptable, but private endpoints are the enterprise default.',
        fix: 'Add Private Link when the organisation’s policy requires it.',
        suggestedComponents: ['private-link'],
        tags: ['network'],
        weight: 0.5,
      }));
    }

    for (const pl of privateLink) {
      if (pl.props.privateDns === false) {
        out.push(makeFinding('network', `dns:${pl.node.id}`, 'warning', 'maintainability', {
          title: 'Private endpoints without private DNS',
          what: 'Private DNS zones are not configured.',
          why: 'Clients keep resolving public IPs; connections fail once public access is disabled.',
          fix: 'Link privatelink.* DNS zones to the hub VNet (or use central DNS forwarding).',
          nodeIds: [pl.node.id],
          tags: ['network'],
        }));
      }
    }

    const isPrivate = privateLink.length > 0 || workspaces.some((w) => w.props.publicNetworkAccess === 'disabled');
    if (isPrivate) {
      for (const bi of graph.ofType('power-bi')) {
        if (bi.props.gateway !== true) {
          out.push(makeFinding('network', `bi-gateway:${bi.node.id}`, 'warning', 'maintainability', {
            title: 'Power BI cannot reach private endpoints',
            what: 'Services are private, but Power BI has no VNet or on-premises data gateway.',
            why: 'The Power BI service runs outside your network; without a gateway, refreshes and DirectQuery fail.',
            fix: 'Configure a VNet data gateway (or an on-premises data gateway) for Power BI.',
            nodeIds: [bi.node.id],
            tags: ['network', 'bi'],
          }));
        }
      }
      for (const p of graph.ofType('devops-pipelines')) {
        if (Number(p.props.selfHostedParallelJobs) < 1) {
          out.push(makeFinding('network', `agents:${p.node.id}`, 'recommendation', 'cicd', {
            title: 'Hosted build agents cannot reach private endpoints',
            what: 'Deployments use Microsoft-hosted agents only.',
            why: 'Microsoft-hosted agents run on the public internet and cannot reach private-only workspaces or storage.',
            fix: 'Add self-hosted agents (or managed DevOps pools) inside the VNet.',
            nodeIds: [p.node.id],
            tags: ['network', 'cicd'],
          }));
        }
      }
    }
    for (const a of graph.ofType('azure-openai')) {
      if (sensitive && a.props.privateEndpoint !== true) {
        out.push(makeFinding('network', `aoai:${a.node.id}`, 'warning', 'security', {
          title: 'Azure OpenAI on a public endpoint',
          what: 'Prompts containing business data travel to a public endpoint.',
          why: 'Sensitive context sent to LLMs should stay on private networks.',
          fix: 'Enable a private endpoint and Entra ID authentication.',
          nodeIds: [a.node.id],
          tags: ['network', 'ai'],
        }));
      }
    }
    return out;
  },
};

export const securityRules: ValidationRule[] = [governanceRule, identityRule, secretsRule, networkRule];
