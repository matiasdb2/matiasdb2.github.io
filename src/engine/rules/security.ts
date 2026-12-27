/**
 * Governance and security rules: catalog, lineage, audit, identity, secrets, network.
 * Severity escalates with the workload profile (production, sensitive, regulated).
 */
import type { Finding } from '../../types';
import { DOCS } from '../../data/docs';
import { PII_METHOD_LABEL } from '../../data/components/shared-props';
import { SECRET_BEARING_AUTH, SOURCE_AUTH_OPTIONS, SOURCE_SPECS, UC_CONNECTION_METHODS, type IngestionMethod, type SourceAuth } from '../../data/source-catalog';
import type { GraphNode } from '../dependency-engine';
import { escalate, makeFinding, type RuleContext, type ValidationRule } from './types';
import { tr, tx } from '../../i18n/site';

// i18n: subscription | management-group | pending | rejected | failed
export const governanceRule: ValidationRule = {
  id: 'governance',
  title: tr('Data governance'),
  description: tr('Databricks workloads need Unity Catalog; sensitive and regulated data need lineage, audit and fine-grained controls.'),
  run({ graph, profile }) {
    const out: Finding[] = [];
    const databricks = graph.nodes.filter((n) => n.def.vendor === 'databricks' && n.def.type !== 'delta-lake');
    const uc = graph.ofType('unity-catalog');
    if (databricks.length) {
      if (uc.length) {
        out.push(makeFinding('governance', 'catalog', 'passed', 'security', {
          title: tr('Unity Catalog governs Databricks assets'),
          what: tr('Permissions, ownership and discovery are centralised in Unity Catalog.'),
          why: tr('Central governance makes access reviewable and consistent across workspaces.'),
          tags: ['governance'],
          weight: 2,
        }));
      } else {
        out.push(makeFinding('governance', 'catalog-missing', escalate(profile.production, 'warning', 'error'), 'security', {
          title: profile.production ? tr('Production workloads without governance') : tr('No data governance layer'),
          what: tr('Databricks processes data, but no governance layer controls who can access which tables and files.'),
          why: tr('Without Unity Catalog, permissions live per workspace (legacy Hive metastore), there is no lineage, no audit of data access and no fine-grained controls. Serverless compute and Lakeflow Connect also require it.'),
          fix: tr('Add Unity Catalog, attach the workspace to a metastore and grant access to Entra ID groups.'),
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
          title: tr('Unity Catalog requires a Premium workspace'),
          what: tx`${standard.map((w) => w.label).join(', ')} ${standard.length > 1 ? tr('use') : tr('uses')} the Standard tier.`,
          why: tr('Standard-tier workspaces cannot be attached to Unity Catalog and lack access controls.'),
          fix: tr('Use the Premium tier.'),
          nodeIds: standard.map((w) => w.node.id),
          tags: ['governance'],
        }));
      }
      const noIso = graph.ofType('databricks-compute').filter((c) => c.props.accessMode === 'no-isolation');
      if (noIso.length) {
        out.push(makeFinding('governance', 'access-mode', 'error', 'security', {
          title: tr('Clusters bypass Unity Catalog'),
          what: tx`${noIso.map((c) => c.label).join(', ')} use "No isolation shared" access mode.`,
          why: tr('No-isolation clusters cannot enforce Unity Catalog permissions — any user on the cluster can read what the cluster can read.'),
          fix: tr('Use standard (shared) or dedicated (single user) access mode.'),
          nodeIds: noIso.map((c) => c.node.id),
          tags: ['governance', 'access'],
        }));
      }
      for (const u of uc) {
        if (u.props.groupBasedGrants === false) {
          out.push(makeFinding('governance', `groups:${u.node.id}`, escalate(profile.separationOfDuties, 'warning', 'error'), 'security', {
            title: tr('Grants assigned to individual users'),
            what: tr('Unity Catalog privileges are granted to individuals rather than groups.'),
            why: tr('Individual grants are impossible to review at scale and survive role changes — a common audit finding.'),
            fix: tr('Grant to Entra ID groups provisioned via SCIM.'),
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
              title: tr('Lineage captured automatically'),
              what: tx`${graph.withCapability('lineage').map((n) => n.label).join(', ')} capture lineage.`,
              why: tr('Lineage answers “where does this number come from?” and supports impact analysis.'),
              tags: ['lineage'],
            })
          : makeFinding('governance', 'lineage-missing', escalate(profile.regulated, 'warning', 'error'), 'security', {
              title: tr('No data lineage'),
              what: tr('The workload requires lineage, but it is not captured.'),
              why: tr('Without lineage, impact analysis and regulatory explanations rely on tribal knowledge.'),
              fix: tr('Enable lineage system tables in Unity Catalog (and Purview for non-Databricks systems if needed).'),
              suggestedComponents: ['unity-catalog', 'purview'],
              tags: ['lineage', 'governance'],
            }),
      );
    }
    if (profile.sensitiveData) out.push(...sensitiveDataFindings(graph, profile.regulated, uc.length > 0));
    if (profile.auditability) {
      out.push(
        graph.has('audit')
          ? makeFinding('governance', 'audit', 'passed', 'security', {
              title: tr('Access is audited'),
              what: tx`${graph.withCapability('audit').map((n) => n.label).join(', ')} record data access and administrative actions.`,
              why: tr('Audit logs are the evidence regulators and security teams ask for.'),
              tags: ['audit'],
            })
          : makeFinding('governance', 'audit-missing', 'error', 'security', {
              title: tr('No audit trail'),
              what: tr('The workload must be auditable, but no audit logging is configured.'),
              why: tr('You cannot demonstrate who accessed sensitive data.'),
              fix: tr('Enable Unity Catalog audit system tables and route diagnostic logs to Azure Monitor.'),
              suggestedComponents: ['unity-catalog', 'azure-monitor'],
              tags: ['audit'],
              weight: 1.5,
            }),
      );
    }
    for (const p of graph.ofType('purview')) {
      if (!uc.length && databricks.length) {
        out.push(makeFinding('governance', `purview-only:${p.node.id}`, 'warning', 'security', {
          title: tr('Purview does not enforce Databricks access'),
          what: tr('Purview is present, but Unity Catalog is not.'),
          why: tr('Purview catalogues and classifies; enforcement inside Databricks is done by Unity Catalog.'),
          fix: tr('Add Unity Catalog and let Purview scan it.'),
          suggestedComponents: ['unity-catalog'],
          nodeIds: [p.node.id],
          tags: ['governance'],
        }));
      }
    }
    return out;
  },
};

/**
 * Sensitive-data exposure. Three different controls, checked separately:
 * - query-time row filters / column masks in Unity Catalog;
 * - protection applied in the pipeline (masking, tokenisation, hashing, anonymisation),
 *   which only helps if the unprotected raw layer is not readable by the same consumers;
 * - direct access to the storage account, which bypasses Unity Catalog entirely.
 */
function sensitiveDataFindings(graph: RuleContext['graph'], regulated: boolean, hasUc: boolean): Finding[] {
  const out: Finding[] = [];
  const fga = graph.withCapability('fine-grained-access');
  const protectors = graph.withCapability('pipeline-protection').filter((p) => graph.dataSuccessors(p.node.id).length > 0);
  const tables = graph.withCapability('table-format');
  const broadRaw = tables.filter((t) => t.props.rawLayerAccess === 'broad');
  const unknownRaw = tables.filter((t) => t.props.rawLayerAccess === 'unknown');
  const methods = [...new Set(protectors.map((p) => PII_METHOD_LABEL[String(p.props.piiProtection)]).filter(Boolean))];

  if (fga.length) {
    out.push(makeFinding('governance', 'fga', 'passed', 'security', {
      title: tr('Fine-grained access on sensitive data'),
      what: tr('Row filters and/or column masks restrict sensitive data at query time.'),
      why: tr('Most users need the table, not every column or row in clear text. These controls apply to queries through Unity Catalog only, not to files read directly from storage.'),
      nodeIds: fga.map((n) => n.node.id),
      tags: ['pii', 'access'],
      docs: [DOCS.ucRowColumn],
    }));
  }
  if (protectors.length) {
    const evidence = protectors.map((p) => `${p.label}: ${PII_METHOD_LABEL[String(p.props.piiProtection)]}`);
    if (broadRaw.length) {
      out.push(makeFinding('governance', 'raw-exposed', escalate(regulated, 'warning', 'error'), 'security', {
        title: tr('Raw sensitive data still readable downstream'),
        what: tx`Sensitive fields are protected in ${protectors.map((p) => p.label).join(', ')}, but analysts and other consumers can also read the unprotected raw layer in ${broadRaw.map((t) => t.label).join(', ')}.`,
        why: tr('Protection in the pipeline only reduces exposure if the raw copy is out of reach. Otherwise the same people read the clear-text values one layer up.'),
        fix: tr('Restrict the bronze (raw) schemas to pipeline identities and a small engineering group, or add column masks on the raw tables.'),
        nodeIds: [...broadRaw.map((t) => t.node.id), ...protectors.map((p) => p.node.id)],
        evidence: [...evidence, ...broadRaw.map((t) => tx`${t.label}: raw layer readable by consumers`)],
        tags: ['pii', 'access', 'governance'],
        weight: 1.5,
        docs: [DOCS.ucBestPractices],
      }));
    } else if (unknownRaw.length) {
      out.push(makeFinding('governance', 'raw-access', 'unknown', 'security', {
        title: tr('Who can read the raw layer?'),
        what: tx`Sensitive fields are protected in ${protectors.map((p) => p.label).join(', ')} (${methods.join('; ')}), but the design does not say who can read the unprotected raw layer.`,
        why: tr('The protection counts only if consumers cannot read the raw tables it starts from.'),
        fix: tx`Set "Who can read the raw (bronze) layer" on ${unknownRaw.map((t) => t.label).join(', ')}.`,
        nodeIds: unknownRaw.map((t) => t.node.id),
        evidence,
        tags: ['pii', 'access'],
      }));
    } else {
      out.push(makeFinding('governance', 'pipeline-protection', 'passed', 'security', {
        title: tr('Sensitive fields protected before consumers see them'),
        what: tx`${protectors.map((p) => p.label).join(', ')} apply ${methods.join('; ')}, and the raw layer is restricted to pipeline identities.`,
        why: protectors.some((p) => p.props.piiProtection === 'tokenize' || p.props.piiProtection === 'hash')
          ? tr('Downstream users never receive the clear values. The protection can be reversed with the token vault, key or a lookup, so whoever holds those must be controlled as tightly as the raw data.')
          : tr('Downstream users never receive the clear values, and the protection cannot be reversed.'),
        nodeIds: protectors.map((p) => p.node.id),
        evidence,
        tags: ['pii', 'access'],
      }));
    }
  }
  if (!fga.length && !protectors.length) {
    out.push(makeFinding('governance', 'fga-missing', escalate(regulated, 'warning', 'error'), 'security', {
      title: tr('Sensitive data without row/column controls'),
      what: tr('The workload handles sensitive data, but nothing restricts the sensitive fields: no row filters or column masks, and no masking or tokenisation in the pipeline.'),
      why: tr('Table-level grants force a choice between over-sharing personal data and creating unmanaged copies.'),
      fix: tr('Add column masks and row filters in Unity Catalog, or protect the fields in a pipeline step (set "Sensitive-field protection" on the processing node) and restrict the raw layer.'),
      suggestedComponents: ['unity-catalog'],
      tags: ['pii', 'access', 'governance'],
      weight: 1.5,
      docs: [DOCS.ucRowColumn, DOCS.ucAbac],
    }));
  }
  if (hasUc) {
    const lakes = graph.withCapability('lake-storage');
    const broad = lakes.filter((l) => l.props.directAccess === 'broad');
    const unknown = lakes.filter((l) => l.props.directAccess === 'unknown');
    if (broad.length) {
      out.push(makeFinding('governance', 'storage-bypass', escalate(regulated, 'warning', 'error'), 'security', {
        title: tr('Direct storage access bypasses Unity Catalog'),
        what: tx`Users or other identities hold data roles on ${broad.map((l) => l.label).join(', ')}, so they can read the files without Unity Catalog.`,
        why: tr('Unity Catalog grants, masks and row filters only apply to access through Databricks. Azure RBAC on the storage account is a separate layer and sees plain files.'),
        fix: tr('Give Storage Blob Data roles only to the Unity Catalog access connector (through a storage credential and external location) and remove them from users and other workloads.'),
        nodeIds: broad.map((l) => l.node.id),
        tags: ['pii', 'access', 'governance'],
        docs: [DOCS.ucExternalLocations, DOCS.ucAdls],
      }));
    } else if (unknown.length) {
      out.push(makeFinding('governance', 'storage-access', 'unknown', 'security', {
        title: tr('Who else can read the storage account?'),
        what: tx`The design does not say whether identities other than the Unity Catalog access connector hold data roles on ${unknown.map((l) => l.label).join(', ')}.`,
        why: tr('Direct access to the files bypasses every Unity Catalog control.'),
        fix: tr('Set "Direct data access to the storage account" on the storage node.'),
        nodeIds: unknown.map((l) => l.node.id),
        tags: ['pii', 'access'],
        docs: [DOCS.ucExternalLocations],
      }));
    } else if (lakes.length) {
      out.push(makeFinding('governance', 'storage-uc-only', 'passed', 'security', {
        title: tr('Storage reached only through Unity Catalog'),
        what: tr('Only the Unity Catalog access connector holds data roles on the storage account.'),
        why: tr('Every read goes through Unity Catalog, so grants, masks and audit apply.'),
        nodeIds: lakes.map((l) => l.node.id),
        tags: ['access'],
      }));
    }
  }
  return out;
}

function ucStorageIdentityFindings(graph: RuleContext['graph'], profile: RuleContext['profile']): Finding[] {
  const out: Finding[] = [];
  for (const u of graph.ofType('unity-catalog')) {
    const si = String(u.props.storageIdentity ?? 'access-connector-system');
    const lakes = graph.withCapability('lake-storage');
    if (!lakes.length) continue;
    if (si === 'service-principal') {
      out.push(makeFinding('identity', `uc-storage:${u.node.id}`, 'recommendation', 'security', {
        title: tr('Unity Catalog reaches storage with a client secret'),
        what: tx`${u.label} uses a service principal with a secret as its storage credential.`,
        why: tr('The secret expires and must be rotated, and it can leak. The Access Connector’s managed identity has no secret at all.'),
        fix: tr('Create an Azure Databricks Access Connector and use its managed identity for the storage credential.'),
        docs: [DOCS.accessConnector], nodeIds: [u.node.id], tags: ['identity', 'secrets'],
      }));
    } else if (si === 'unknown') {
      if (profile.sensitiveData || profile.regulated) {
        out.push(makeFinding('identity', `uc-storage:${u.node.id}`, 'unknown', 'security', {
          title: tr('Storage identity for Unity Catalog not decided'),
          what: tx`Which identity ${u.label} uses to read and write storage is not recorded.`,
          why: tr('It decides who can change data access outside Databricks and whether a secret must be rotated.'),
          fix: tr('Use the Access Connector’s managed identity (system-assigned unless you need to reuse it).'),
          docs: [DOCS.accessConnector], nodeIds: [u.node.id], tags: ['identity'],
        }));
      }
    } else {
      out.push(makeFinding('identity', `uc-storage:${u.node.id}`, 'passed', 'security', {
        title: tr('Unity Catalog uses a managed identity for storage'),
        what: tx`${u.label} reaches storage through the Access Connector’s ${si === 'access-connector-user' ? tr('user-assigned') : tr('system-assigned')} managed identity.`,
        why: si === 'access-connector-user'
          ? tr('No secret to rotate. A user-assigned identity can be reused and pre-authorised, but its lifecycle is yours to manage.')
          : tr('No secret to rotate, and the identity is deleted with the connector.'),
        assumption: tr('Only the Access Connector identity should hold data roles on the storage account; broad direct access is checked separately.'),
        docs: [DOCS.accessConnector], nodeIds: [u.node.id], tags: ['identity'],
      }));
    }
  }
  return out;
}

export const identityRule: ValidationRule = {
  id: 'identity',
  title: tr('Identity and access management'),
  description: tr('Authentication, group provisioning, workload identities and privileged access.'),
  run({ graph, profile }) {
    const out: Finding[] = [];
    if (graph.nodes.length < 2) return out;
    out.push(...ucStorageIdentityFindings(graph, profile));
    const entra = graph.ofType('entra-id');
    if (!entra.length) {
      out.push(makeFinding('identity', 'missing', escalate(profile.sensitiveData, 'warning', 'error'), 'security', {
        title: tr('Identity strategy not defined'),
        what: tr('The design does not show how users and workloads authenticate.'),
        why: tr('Every access decision — Unity Catalog grants, storage RBAC, Power BI — resolves to an identity. Without SSO and groups, access is managed by hand and drifts.'),
        fix: tr('Add Microsoft Entra ID with SCIM group provisioning into Databricks and managed identities for automation.'),
        suggestedComponents: ['entra-id'],
        tags: ['identity', 'access'],
        weight: 1.5,
      }));
      return out;
    }
    out.push(makeFinding('identity', 'present', 'passed', 'security', {
      title: tr('Centralised identity with Entra ID'),
      what: tr('Users and workloads authenticate with Microsoft Entra ID.'),
      why: tr('Central identity enables SSO, MFA and group-based access.'),
      tags: ['identity'],
    }));
    for (const e of entra) {
      if (e.props.scimProvisioning === false) {
        out.push(makeFinding('identity', `scim:${e.node.id}`, 'recommendation', 'security', {
          title: tr('Groups are not provisioned automatically'),
          what: tr('Group membership is not synchronised into Databricks.'),
          why: tr('Manually maintained groups drift from HR reality; leavers keep access.'),
          fix: tr('Enable automatic identity management / SCIM provisioning.'),
          nodeIds: [e.node.id],
          tags: ['identity'],
        }));
      }
      if (e.props.managedIdentities === false) {
        out.push(makeFinding('identity', `mi:${e.node.id}`, 'warning', 'security', {
          title: tr('Automation runs on personal or secret-based identities'),
          what: tr('Managed identities and service principals are not used for automation.'),
          why: tr('Jobs tied to people break when they leave; secrets in pipelines leak and expire.'),
          fix: tr('Use managed identities (ADF, Access Connector) and service principals (jobs, CI/CD).'),
          nodeIds: [e.node.id],
          tags: ['identity', 'secrets'],
        }));
      }
      const strict = profile.regulated || profile.separationOfDuties;
      const scope = String(e.props.adminRoleScope ?? 'resource-group');
      if (scope === 'subscription' || scope === 'management-group') {
        out.push(makeFinding('identity', `scope:${e.node.id}`, strict ? 'warning' : 'recommendation', 'security', {
          title: tr('Admin roles assigned too broadly'),
          what: tx`Platform admin roles are assigned at ${scope === 'subscription' ? tr('subscription') : tr('management-group')} scope${e.props.pim === true ? '' : tr(', as standing assignments')}.`,
          why: tr('Role assignments are inherited by everything below the scope, so admins of the data platform also control unrelated resources, and a compromised account reaches all of them.'),
          fix: tr('Assign Owner/Contributor on the platform resource groups only, and make the assignments eligible through PIM.'),
          evidence: [tx`Scope: ${tr(String(scope))}`, `PIM: ${e.props.pim === true ? 'on' : 'off'}`],
          docs: [DOCS.rbacScope, DOCS.pim], nodeIds: [e.node.id], tags: ['identity', 'access'],
        }));
      } else if (scope === 'unknown' && strict) {
        out.push(makeFinding('identity', `scope:${e.node.id}`, 'unknown', 'security', {
          title: tr('Admin role scope not decided'),
          what: tr('The scope of platform admin role assignments is not recorded.'),
          why: tr('With separation of duties or regulation, reviewers check where admin rights are inherited from.'),
          fix: tr('Decide the scope (resource group is the usual answer) and record it on Entra ID.'),
          docs: [DOCS.rbacScope], nodeIds: [e.node.id], tags: ['identity'],
        }));
      }
      const wi = String(e.props.workloadIdentities ?? 'per-environment');
      if (wi === 'shared' && profile.production) {
        out.push(makeFinding('identity', `shared-identity:${e.node.id}`, strict ? 'warning' : 'recommendation', 'security', {
          title: tr('One automation identity for every environment'),
          what: tr('The same service principal or managed identity runs automation in all environments.'),
          why: tr('Anything that runs as it in dev or test can also write to production, so environment separation exists only on paper.'),
          fix: tr('Create one identity per environment and grant each only its own workspace, catalog and storage.'),
          docs: [DOCS.managedIdentities], nodeIds: [e.node.id], tags: ['identity', 'environments'],
        }));
      }
      if (profile.separationOfDuties && e.props.pim !== true) {
        out.push(makeFinding('identity', `pim:${e.node.id}`, 'warning', 'security', {
          title: tr('Standing admin privileges'),
          what: tr('Privileged Identity Management is not used for administrative roles.'),
          why: tr('Permanent admin rights undermine separation of duties and enlarge the blast radius of a compromised account.'),
          fix: tr('Enable PIM for workspace, metastore and subscription admin roles. Keep roles tightly scoped and a monitored break-glass account: PIM reduces standing privilege, it does not replace those.'),
          docs: [DOCS.pim],
          nodeIds: [e.node.id],
          tags: ['separation-of-duties', 'identity'],
        }));
      }
      if (profile.production && e.props.conditionalAccess === false) {
        out.push(makeFinding('identity', `ca:${e.node.id}`, 'warning', 'security', {
          title: tr('No conditional access / MFA'),
          what: tr('Interactive access is not protected by conditional access policies.'),
          why: tr('Password-only access to production data platforms is a common breach path.'),
          fix: tr('Require MFA and compliant devices for Databricks and Power BI.'),
          nodeIds: [e.node.id],
          tags: ['identity'],
        }));
      }
    }
    for (const j of graph.ofType('lakeflow-jobs')) {
      if (profile.production && j.props.runAsServicePrincipal === false) {
        out.push(makeFinding('identity', `runas:${j.node.id}`, 'warning', 'security', {
          title: tr('Production jobs run as a person'),
          what: tx`${j.label} does not run as a service principal.`,
          why: tr('Jobs inherit the owner’s broad permissions and fail when the person leaves.'),
          fix: tr('Set run-as to a service principal with least privilege.'),
          nodeIds: [j.node.id],
          tags: ['identity', 'separation-of-duties'],
        }));
      }
    }
    return out;
  },
};

/**
 * Secrets management.
 *
 * A secret store is needed only where secret material exists: a source that signs in with
 * a password, key or client secret; a service principal with a client secret; code that
 * calls another system with an API key. A managed identity or federated credential leaves
 * nothing to store. Credentials used by Lakeflow Connect and Lakehouse Federation live in a
 * Unity Catalog connection, which is itself a governed credential store.
 */
interface SecretNeed {
  /** Where the secret comes from (a source, or the service itself). */
  subject: GraphNode;
  /** Services that must read the secret at run time. */
  holders: GraphNode[];
  reason: string;
}

const IDENTITY_LABEL: Record<string, string> = {
  'managed-identity': tr('a managed identity'),
  'sp-federated': tr('a service principal with a federated credential or certificate'),
};

export const secretsRule: ValidationRule = {
  id: 'secrets',
  title: tr('Secrets management'),
  description: tr('Secret material (passwords, keys, client secrets) must live in a secret store; identity-based access needs no secret.'),
  run({ graph, profile }) {
    const out: Finding[] = [];
    const needs: SecretNeed[] = [];
    const ucHeld: GraphNode[] = [];
    const undecided: { node: GraphNode; what: string }[] = [];
    const identityOnly: string[] = [];

    for (const src of graph.withCapability('data-source')) {
      const auth = String(src.props.authentication ?? 'unknown');
      const method = String(src.props.method) as IngestionMethod;
      if (auth === 'unknown') {
        undecided.push({ node: src, what: tx`${src.label}: authentication` });
        continue;
      }
      if (!SECRET_BEARING_AUTH.includes(auth as SourceAuth)) {
        if (auth === 'entra') identityOnly.push(tx`${src.label} is read with Entra ID (no stored secret)`);
        continue;
      }
      if (UC_CONNECTION_METHODS.includes(method)) {
        ucHeld.push(src);
        continue;
      }
      const holders = graph.dataSuccessors(src.node.id);
      needs.push({ subject: src, holders, reason: tx`${src.label} signs in with ${SOURCE_AUTH_OPTIONS[auth as SourceAuth].label.toLowerCase()}` });
    }

    for (const n of graph.nodes) {
      const identity = n.props.identity;
      if (identity === 'sp-secret') needs.push({ subject: n, holders: [n], reason: tx`${n.label} uses a service principal with a client secret` });
      else if (identity === 'unknown') undecided.push({ node: n, what: tx`${n.label}: workload identity` });
      else if (typeof identity === 'string' && IDENTITY_LABEL[identity]) identityOnly.push(tx`${n.label} uses ${IDENTITY_LABEL[identity]}`);
      const ext = n.props.externalCredentials;
      if (ext === 'secret') needs.push({ subject: n, holders: [n], reason: tx`code on ${n.label} calls another system with a stored credential` });
      else if (ext === 'unknown') undecided.push({ node: n, what: tx`${n.label}: credentials for other systems` });
      if (n.def.type === 'azure-openai') {
        if (n.props.authMode === 'api-key') {
          const callers = graph.neighbours(n.node.id).filter((c) => c.def.category !== 'security');
          needs.push({ subject: n, holders: callers.length ? callers : [n], reason: tx`${n.label} is called with an API key` });
        } else if (n.props.authMode === 'unknown') undecided.push({ node: n, what: tx`${n.label}: caller authentication` });
      }
    }

    const vaults = graph.withCapability('secrets');
    const docs = [DOCS.managedIdentities, DOCS.databricksSecrets];

    if (ucHeld.length) {
      out.push(makeFinding('secrets', 'uc-connection', 'passed', 'security', {
        title: tr('Source credentials held in Unity Catalog connections'),
        what: tx`${ucHeld.map((n) => n.label).join(', ')} ${ucHeld.length > 1 ? tr('are') : tr('is')} read through Lakeflow Connect, federation or Delta Sharing, which keep the credential in Unity Catalog (a connection or a share).`,
        why: tr('The secret never appears in code, and access to the connection is granted and audited in Unity Catalog. Rotation still happens on the source side, then on the connection.'),
        nodeIds: ucHeld.map((n) => n.node.id),
        evidence: ucHeld.map((n) => tx`${n.label}: authentication ${String(n.props.authentication)}, method ${String(n.props.method)}`),
        tags: ['secrets'],
        docs: [DOCS.ucConnections],
      }));
    }

    if (needs.length) {
      if (!vaults.length) {
        const holders = [...new Set(needs.flatMap((x) => x.holders))];
        out.push(makeFinding('secrets', 'missing', escalate(profile.sensitiveData, 'warning', 'error'), 'security', {
          title: tr('No secret store'),
          what: tx`The design holds secret material but has no secret store: ${needs.map((x) => x.reason).join('; ')}.`,
          why: tr('Without a secret store, credentials end up in notebooks, pipeline definitions or Git history, cannot be rotated and leak easily.'),
          fix: tr('Add Azure Key Vault and read it through Key Vault-backed secret scopes (Databricks) or Key Vault linked services (ADF). Better still, remove the secret: use a managed identity or a Unity Catalog connection where the source supports it.'),
          suggestedComponents: ['key-vault'],
          nodeIds: [...new Set([...needs.map((x) => x.subject.node.id), ...holders.map((h) => h.node.id)])],
          evidence: needs.map((x) => x.reason),
          basis: 'best-practice',
          tags: ['secrets'],
          docs: [DOCS.keyVault, ...docs],
        }));
      } else {
        for (const need of needs) {
          const linked = need.holders.length === 0 || need.holders.some((h) => graph.isConnectedTo(h.node.id, 'secrets'));
          out.push(
            linked
              ? makeFinding('secrets', `stored:${need.subject.node.id}`, 'passed', 'security', {
                  title: tx`${need.subject.label}: secret read from the secret store`,
                  what: tx`${need.reason}, and ${need.holders.length ? need.holders.map((h) => h.label).join(', ') : tr('it')} reads it from ${vaults.map((v) => v.label).join(', ')}.`,
                  why: tr('A central secret store allows rotation and audits every read. It does not grant access to the source: the account behind the secret still needs the right permissions there.'),
                  nodeIds: [need.subject.node.id],
                  tags: ['secrets'],
                })
              : makeFinding('secrets', `unlinked:${need.subject.node.id}`, 'recommendation', 'security', {
                  title: tx`${need.subject.label}: secret store not connected`,
                  what: tx`${need.reason}, but ${need.holders.map((h) => h.label).join(', ')} ${need.holders.length > 1 ? tr('are') : tr('is')} not connected to a secret store.`,
                  why: tr('A secret store helps only if the service that needs the secret reads it from there, instead of keeping a copy in its own configuration.'),
                  fix: tx`Connect ${need.holders.map((h) => h.label).join(', ')} to ${vaults[0].label}.`,
                  nodeIds: [need.subject.node.id, ...need.holders.map((h) => h.node.id)],
                  basis: 'best-practice',
                  tags: ['secrets'],
                  docs,
                }),
          );
        }
      }
    } else if (identityOnly.length && !undecided.length) {
      out.push(makeFinding('secrets', 'identity-only', 'passed', 'security', {
        title: tr('No stored secrets needed'),
        what: tr('Every connection in the design uses an identity rather than a stored secret, so there is nothing to put in a secret store.'),
        why: tr('Managed identities and federated credentials cannot leak from code or expire unnoticed. They still need authorisation: grant each identity the narrowest role on each target (for example Storage Blob Data Reader on one container, or a Unity Catalog grant).'),
        evidence: identityOnly,
        tags: ['secrets', 'identity'],
        docs: [DOCS.managedIdentities],
      }));
    }

    if (undecided.length) {
      out.push(makeFinding('secrets', 'undecided', 'unknown', 'security', {
        title: tr('Authentication not decided'),
        what: tx`The design does not say how these connect: ${undecided.map((u) => u.what).join('; ')}.`,
        why: tr('Whether a secret store is needed depends on it. A managed identity needs no stored secret; a password, API key or client secret does.'),
        fix: tr('Choose the authentication in each component’s settings. Prefer Entra ID with a managed identity where the target supports it.'),
        nodeIds: [...new Set(undecided.map((u) => u.node.node.id))],
        tags: ['secrets'],
        docs,
      }));
    }

    for (const v of graph.ofType('key-vault')) {
      if (v.props.purgeProtection === false) {
        out.push(makeFinding('secrets', `purge:${v.node.id}`, escalate(profile.regulated, 'recommendation', 'warning'), 'security', {
          title: tr('Key Vault without purge protection'),
          what: tx`${v.label} can be permanently deleted immediately.`,
          why: tr('Accidental or malicious deletion of keys used for encryption can make data unrecoverable.'),
          fix: tr('Enable soft delete with purge protection.'),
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
  title: tr('Network security'),
  description: tr('Sensitive platforms need private connectivity; private connectivity changes how BI and CI/CD reach services.'),
  run({ graph, profile }) {
    const out: Finding[] = [];
    if (graph.nodes.length < 2) return out;
    const workspaces = graph.ofType('databricks-workspace');
    const allPrivateLink = graph.ofType('private-link');
    const sensitive = profile.sensitiveData || profile.regulated;
    const plTargets = new Map(allPrivateLink.map((pl) => [pl.node.id, privateTargets(graph, pl)]));
    for (const pl of allPrivateLink) {
      const status = String(pl.props.status ?? 'approved');
      if (!plTargets.get(pl.node.id)!.length) {
        out.push(makeFinding('network', `pl-untargeted:${pl.node.id}`, 'warning', 'security', {
          title: tr('Private endpoint not attached to any service'),
          what: tx`${pl.label} is not connected to a target service, so it protects nothing in this design.`,
          why: tr('A private endpoint gives one service a private IP. It does not make the rest of the design private.'),
          fix: tx`Connect ${pl.label} to each service it fronts (ADLS, Key Vault, the workspace, Event Hubs…).`,
          docs: [DOCS.storagePrivateEndpoints], nodeIds: [pl.node.id], tags: ['network'],
        }));
      } else if (status === 'pending' || status === 'failed') {
        out.push(makeFinding('network', `pl-status:${pl.node.id}`, 'warning', 'security', {
          title: status === 'pending' ? tr('Private endpoint waiting for approval') : tr('Private endpoint failed'),
          what: tx`${pl.label} is ${status === 'pending' ? tr('pending approval') : tr('failed or rejected')}, so no traffic uses it yet.`,
          why: tr('Until the target owner approves the connection, clients either fail or fall back to the public endpoint.'),
          fix: tr('Approve the connection on the target resource (ideally in infrastructure as code), then disable public access.'),
          evidence: [tx`Status: ${tr(String(status))}`], nodeIds: [pl.node.id], tags: ['network'],
        }));
      } else if (status === 'unknown') {
        out.push(makeFinding('network', `pl-status:${pl.node.id}`, 'unknown', 'security', {
          title: tr('Private endpoint status not known'),
          what: tx`Whether ${pl.label} is approved is not recorded.`,
          why: tr('An endpoint that is not approved carries no traffic, so it cannot be counted as protection.'),
          fix: tr('Set the connection status once known.'),
          nodeIds: [pl.node.id], tags: ['network'],
        }));
      }
      const storage = plTargets.get(pl.node.id)!.filter((t) => t.caps.has('lake-storage'));
      const sub = String(pl.props.storageSubresources ?? 'dfs-blob');
      if (storage.length && sub !== 'dfs-blob') {
        out.push(makeFinding('network', `pl-subresource:${pl.node.id}`, 'recommendation', 'maintainability', {
          title: tx`Only the ${sub} endpoint for storage`,
          what: tx`${pl.label} reaches ${storage.map((s) => s.label).join(', ')} through the ${sub} sub-resource only.`,
          why: tr('Databricks reads ADLS through dfs, and some features and tools call the blob endpoint. With public access off, calls to the missing sub-resource fail.'),
          fix: tr('Create endpoints for both dfs and blob, each with its privatelink DNS zone.'),
          docs: [DOCS.storagePrivateEndpoints, DOCS.privateEndpointDns], nodeIds: [pl.node.id], tags: ['network'],
        }));
      }
    }
    // Only approved endpoints with a target count as private connectivity.
    const privateLink = allPrivateLink.filter((pl) => String(pl.props.status ?? 'approved') === 'approved' && plTargets.get(pl.node.id)!.length > 0);
    const covered = new Set(privateLink.flatMap((pl) => plTargets.get(pl.node.id)!.map((t) => t.node.id)));
    const hardenedWorkspace = (w: (typeof workspaces)[number]) => w.props.vnetInjection === true && w.props.secureClusterConnectivity === true;

    if (sensitive) {
      if (!privateLink.length) {
        out.push(makeFinding('network', 'private-missing', escalate(profile.regulated, 'warning', 'error'), 'security', {
          title: tr('Data services exposed on public endpoints'),
          what: allPrivateLink.length
            ? tr('Private Link is in the design, but no approved endpoint is attached to a service, so data services remain reachable from the internet.')
            : tr('Sensitive data is stored and processed on services reachable from the internet.'),
          why: tr('Even with authentication, public endpoints enlarge the attack surface and enable exfiltration paths that many security policies forbid.'),
          fix: tr('Add private endpoints (Private Link) for ADLS, Key Vault and the Databricks workspace, then disable public network access.'),
          suggestedComponents: ['private-link'],
          tags: ['network'],
          weight: 1.5,
        }));
      } else {
        const exposed = [...graph.withCapability('lake-storage'), ...graph.ofType('key-vault')].filter((n) => !covered.has(n.node.id));
        if (exposed.length) {
          out.push(makeFinding('network', 'private-partial', escalate(profile.regulated, 'warning', 'error'), 'security', {
            title: tr('Some data services have no private endpoint'),
            what: tx`${exposed.map((n) => n.label).join(', ')} ${exposed.length > 1 ? tr('are') : tr('is')} not connected to an approved private endpoint.`,
            why: tr('Private endpoints protect only the services they front. Each storage account and vault needs its own.'),
            fix: tr('Connect an approved private endpoint to each listed service, then disable its public network access.'),
            evidence: [tx`Private endpoints cover: ${[...covered].map((id) => graph.nodes.find((n) => n.node.id === id)?.label).join(', ')}`],
            docs: [DOCS.storagePrivateEndpoints], nodeIds: exposed.map((n) => n.node.id), tags: ['network'],
          }));
        }
        out.push(makeFinding('network', 'private', 'passed', 'security', {
          title: tr('Private connectivity in place'),
          what: tx`Approved private endpoints front ${[...covered].map((id) => graph.nodes.find((n) => n.node.id === id)?.label).join(', ')}.`,
          why: tr('Removes public attack surface for data services.'),
          tags: ['network'],
        }));
      }
      for (const w of workspaces) {
        if (!hardenedWorkspace(w)) {
          out.push(makeFinding('network', `ws:${w.node.id}`, escalate(profile.regulated, 'recommendation', 'warning'), 'security', {
            title: tr('Workspace compute not in your network'),
            what: tx`${w.label} does not use VNet injection with secure cluster connectivity.`,
            why: tr('Classic compute then runs in a Databricks-managed VNet, and you cannot control egress or route to on-prem sources.'),
            fix: tr('Enable VNet injection and secure cluster connectivity (no public IP). Note: this is chosen when the workspace is created.'),
            nodeIds: [w.node.id],
            tags: ['network'],
          }));
        }
        if (profile.regulated && w.props.publicNetworkAccess !== 'disabled') {
          out.push(makeFinding('network', `public:${w.node.id}`, 'warning', 'security', {
            title: tr('Workspace reachable from the internet'),
            what: tx`${w.label} allows public network access to its UI and APIs.`,
            why: tr('Regulated environments usually require front-end Private Link with public access disabled.'),
            fix: tr('Configure front-end Private Link and disable public network access.'),
            nodeIds: [w.node.id],
            tags: ['network'],
          }));
        }
      }
    }
    // Without sensitive or regulated data, public endpoints are acceptable: the validation panel
    // lists Private Link under "Not required for this workload" with the reason, instead of a
    // recommendation that would contradict it.

    for (const pl of privateLink) {
      if (pl.props.privateDns === false) {
        out.push(makeFinding('network', `dns:${pl.node.id}`, 'warning', 'maintainability', {
          title: tr('Private endpoints without private DNS'),
          what: tr('Private DNS zones are not configured.'),
          why: tr('Clients keep resolving public IPs; connections fail once public access is disabled.'),
          fix: tr('Link privatelink.* DNS zones to the hub VNet (or use central DNS forwarding).'),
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
            title: tr('Power BI cannot reach private endpoints'),
            what: tr('Services are private, but Power BI has no VNet or on-premises data gateway.'),
            why: tr('The Power BI service runs outside your network; without a gateway, refreshes and DirectQuery fail.'),
            fix: tr('Configure a VNet data gateway (or an on-premises data gateway) for Power BI.'),
            nodeIds: [bi.node.id],
            tags: ['network', 'bi'],
          }));
        }
      }
      for (const p of graph.ofType('devops-pipelines')) {
        if (Number(p.props.selfHostedParallelJobs) < 1) {
          out.push(makeFinding('network', `agents:${p.node.id}`, 'recommendation', 'cicd', {
            title: tr('Hosted build agents cannot reach private endpoints'),
            what: tr('Deployments use Microsoft-hosted agents only.'),
            why: tr('Microsoft-hosted agents run on the public internet and cannot reach private-only workspaces or storage.'),
            fix: tr('Add self-hosted agents (or managed DevOps pools) inside the VNet.'),
            nodeIds: [p.node.id],
            tags: ['network', 'cicd'],
          }));
        }
      }
    }
    for (const a of graph.ofType('azure-openai')) {
      if (sensitive && a.props.privateEndpoint !== true) {
        out.push(makeFinding('network', `aoai:${a.node.id}`, 'warning', 'security', {
          title: tr('Azure OpenAI on a public endpoint'),
          what: tr('Prompts containing business data travel to a public endpoint.'),
          why: tr('Sensitive context sent to LLMs should stay on private networks.'),
          fix: tr('Enable a private endpoint and Entra ID authentication.'),
          nodeIds: [a.node.id],
          tags: ['network', 'ai'],
        }));
      }
    }
    out.push(...networkInfrastructureFindings(graph, profile, privateLink.length > 0));
    return out;
  },
};

/** Services a private endpoint is connected to on the canvas (network infrastructure excluded). */
function privateTargets(graph: RuleContext['graph'], pl: GraphNode): GraphNode[] {
  return graph.edges
    .filter((e) => e.source.node.id === pl.node.id || e.target.node.id === pl.node.id)
    .map((e) => (e.source.node.id === pl.node.id ? e.target : e.source))
    .filter((n) => n.def.category !== 'network');
}

/** Compute that runs in the Databricks serverless plane, outside the customer VNet. */
function serverlessNodes(graph: RuleContext['graph']) {
  return graph.nodes.filter((n) =>
    n.caps.has('serverless-compute') ||
    n.def.type === 'lakeflow-connect' ||
    (n.def.type === 'lakeflow-pipelines' && n.props.serverless !== false) ||
    (n.def.type === 'dbsql-warehouse' && n.props.warehouseType === 'serverless'));
}

/**
 * Checks for the network infrastructure itself: VNets, egress, hybrid connectivity, DNS and
 * serverless private access. They only fire once the design uses private networking, so
 * simple public designs are not flooded with network advice.
 */
function networkInfrastructureFindings(graph: RuleContext['graph'], profile: RuleContext['profile'], hasPrivateLink: boolean): Finding[] {
  const out: Finding[] = [];
  const sensitive = profile.sensitiveData || profile.regulated;
  const injected = graph.ofType('databricks-workspace').filter((w) => w.props.vnetInjection === true);
  const names = (ns: { label: string }[]) => ns.map((n) => n.label).join(', ');
  const noEgress = profile.publicEgress === 'prohibited';
  const egressEvidence = noEgress ? [tr('Workload brief: no public internet egress')] : undefined;

  for (const v of graph.ofType('vnet')) {
    if (v.props.nsgOnSubnets === false) {
      out.push(makeFinding('network', `nsg:${v.node.id}`, 'warning', 'security', {
        title: tr('Subnets without network security groups'),
        what: tx`${v.label} has subnets with no network security group.`,
        why: tr('Without NSGs any resource in the VNet can reach any other on any port, and a VNet-injected workspace will not deploy without them on its subnets.'),
        fix: tx`Attach NSGs to every subnet of ${v.label}.`,
        nodeIds: [v.node.id],
        tags: ['network'],
      }));
    }
  }

  // Explicit outbound path for clusters with no public IP.
  const noPublicIp = injected.filter((w) => w.props.secureClusterConnectivity === true);
  if (noPublicIp.length) {
    if (!graph.has('stable-egress')) {
      out.push(makeFinding('network', 'egress-path', escalate(profile.production, 'recommendation', 'warning'), 'operations', {
        title: tr('No explicit outbound path for clusters'),
        what: tx`${names(noPublicIp)} runs clusters with no public IP in your VNet, but the design has no NAT gateway or firewall.`,
        why: tr('Clusters still open outbound connections to the Databricks control plane and package repositories. Azure is retiring implicit default outbound access, so the path has to be explicit or clusters can fail to start.'),
        fix: tr('Add a NAT gateway on the workspace subnets, or route them through Azure Firewall.'),
        suggestedComponents: ['nat-gateway', 'azure-firewall'],
        nodeIds: noPublicIp.map((w) => w.node.id),
        tags: ['network'],
      }));
    } else {
      out.push(makeFinding('network', 'egress-path', 'passed', 'operations', {
        title: tr('Explicit outbound path for clusters'),
        what: tr('Clusters leave the VNet through a NAT gateway or firewall.'),
        why: tr('A stable, explicit egress keeps clusters starting and gives one IP that partners can allow-list.'),
        tags: ['network'],
      }));
    }
  }

  if ((sensitive || noEgress) && injected.length) {
    if (!graph.has('egress-control')) {
      out.push(makeFinding('network', 'egress-filter', escalate(profile.regulated || noEgress, 'recommendation', 'warning'), 'security', {
        evidence: egressEvidence, basis: noEgress ? 'requirement' : 'best-practice',
        title: tr('Outbound traffic from clusters is not filtered'),
        what: tr('Classic compute can reach any address on the internet.'),
        why: tr('Code on a cluster can send sensitive data anywhere. Filtering egress closes the main exfiltration path and logs every outbound connection.'),
        fix: tr('Route the workspace subnets through Azure Firewall with user-defined routes, allowing only the Databricks endpoints and approved destinations.'),
        suggestedComponents: ['azure-firewall'],
        tags: ['network'],
      }));
    } else {
      out.push(makeFinding('network', 'egress-filter', 'passed', 'security', {
        title: tr('Cluster egress filtered'),
        what: tr('Outbound traffic from classic compute goes through a firewall.'),
        why: tr('Only approved destinations are reachable, and connections are logged.'),
        tags: ['network'],
      }));
    }
  }

  const serverless = serverlessNodes(graph);
  if (serverless.length) {
    // Private endpoints pointing at the lake mean storage can disable public access.
    const privateLake = graph.edges.some((e) =>
      (e.source.def.type === 'private-link' && e.target.caps.has('lake-storage')) ||
      (e.target.def.type === 'private-link' && e.source.caps.has('lake-storage')));
    if (privateLake && !graph.has('serverless-private-access')) {
      out.push(makeFinding('network', 'serverless-private', 'warning', 'operations', {
        title: tr('Serverless compute cannot reach private storage'),
        what: tx`Storage is reached through private endpoints, but ${names(serverless)} run on serverless compute, outside your VNet.`,
        why: tr('Once public network access on the storage account is disabled, serverless compute needs its own private endpoints to read and write it.'),
        fix: tr('Add a serverless network connectivity configuration (NCC) with private endpoints to ADLS (dfs and blob).'),
        suggestedComponents: ['databricks-ncc'],
        nodeIds: serverless.map((n) => n.node.id),
        tags: ['network'],
      }));
    }
    if ((sensitive || noEgress) && !graph.has('serverless-egress-control')) {
      out.push(makeFinding('network', 'serverless-egress', noEgress ? 'warning' : 'recommendation', 'security', {
        evidence: egressEvidence, basis: noEgress ? 'requirement' : 'best-practice', docs: [DOCS.serverlessNetworking],
        title: tr('Serverless egress is unrestricted'),
        what: tx`${names(serverless)} can reach any internet destination.`,
        why: tr('Serverless compute does not pass through your firewall. A serverless network policy is the equivalent control for it.'),
        fix: tr('Attach an NCC and set its serverless network policy to restricted, allowing only approved destinations.'),
        suggestedComponents: ['databricks-ncc'],
        tags: ['network'],
      }));
    }
  }

  // Serverless compute does not use the VNet's ExpressRoute or VPN route.
  const sspec = (n: GraphNode) => SOURCE_SPECS[n.def.type as keyof typeof SOURCE_SPECS];
  const onPremPath = graph.ofType('databricks-ncc').some((n) => n.props.onPremPath === 'private-link-service');
  for (const e of graph.edges) {
    const spec = sspec(e.source);
    if (!spec?.locations.includes('onprem') || (e.source.props.location ?? spec.locations[0]) !== 'onprem') continue;
    if (e.target.def.type === 'lakeflow-connect' || !serverless.some((s) => s.node.id === e.target.node.id) || onPremPath) continue;
    out.push(makeFinding('network', `serverless-onprem:${e.target.node.id}`, 'warning', 'operations', {
      title: tr('Serverless compute cannot reach the datacentre'),
      what: tx`${e.target.label} runs on serverless compute and reads ${e.source.label}, which is on-premises.`,
      why: tr('ExpressRoute or VPN routes serve your VNet and classic compute. Serverless runs in the Databricks-managed plane and does not use them.'),
      fix: tr('Read the source from classic compute in a VNet with a route to the datacentre, land files from on-premises, or add an NCC private endpoint to a Private Link service in front of the source (check availability).'),
      docs: [DOCS.serverlessNetworking], nodeIds: [e.target.node.id, e.source.node.id], tags: ['network'],
    }));
  }

  // People and systems need a way in to private-only workspaces and endpoints.
  const routedToOnPrem = graph.has('hybrid-network') || graph.ofType('databricks-workspace').some((w) => String(w.props.onPremConnectivity ?? 'none') !== 'none');
  for (const w of graph.ofType('databricks-workspace').filter((x) => x.props.publicNetworkAccess === 'disabled')) {
    if (!routedToOnPrem && !graph.has('admin-access')) {
      out.push(makeFinding('network', `reach:${w.node.id}`, 'warning', 'operations', {
        title: tr('Nobody can open the private workspace'),
        what: tx`${w.label} has public access disabled, and the design has no ExpressRoute, VPN or Bastion.`,
        why: tr('With public access off, the workspace UI and APIs are reachable only from networks connected to its front-end private endpoint.'),
        fix: tr('Add an ExpressRoute or VPN gateway so corporate users reach the VNet, or Azure Bastion with a jump VM for administrators.'),
        suggestedComponents: ['expressroute-gateway', 'vpn-gateway', 'bastion'],
        nodeIds: [w.node.id],
        tags: ['network'],
      }));
    }
  }

  if (hasPrivateLink && routedToOnPrem) {
    if (!graph.has('hybrid-dns')) {
      out.push(makeFinding('network', 'hybrid-dns', 'recommendation', 'maintainability', {
        title: tr('On-premises clients cannot resolve private endpoints'),
        what: tr('The design connects to the datacentre and uses private endpoints, but nothing forwards privatelink.* DNS queries from on-premises.'),
        why: tr('On-premises DNS keeps resolving public addresses, so users and tools in the datacentre fail once public access is disabled.'),
        fix: tr('Add an Azure DNS Private Resolver in the hub and conditional forwarders on the on-premises DNS servers.'),
        suggestedComponents: ['dns-private-resolver'],
        tags: ['network'],
      }));
    } else {
      out.push(makeFinding('network', 'hybrid-dns', 'passed', 'maintainability', {
        title: tr('Private endpoints resolvable from on-premises'),
        what: tr('A DNS Private Resolver answers privatelink.* queries forwarded from the datacentre.'),
        why: tr('Users and on-prem systems reach private services by their normal names.'),
        tags: ['network'],
      }));
    }
  }

  const gateways = graph.withCapability('hybrid-network');
  if (gateways.length && profile.onPremSources) {
    for (const w of injected.filter((x) => String(x.props.onPremConnectivity ?? 'none') === 'none')) {
      out.push(makeFinding('network', `route:${w.node.id}`, 'recommendation', 'maintainability', {
        title: tr('Workspace not routed to the datacentre'),
        what: tx`${names(gateways)} is in the design, but ${w.label} has on-premises connectivity set to none.`,
        why: tr('Classic compute in the workspace then has no route to on-prem sources, even though the gateway exists.'),
        fix: tx`Set “Private connectivity to on-premises” on ${w.label} to match the gateway (ExpressRoute or VPN), and peer its VNet to the hub with gateway transit.`,
        nodeIds: [w.node.id],
        tags: ['network'],
      }));
    }
  }
  return out;
}

export const securityRules: ValidationRule[] = [governanceRule, identityRule, secretsRule, networkRule];
