/**
 * Governance and security rules: catalog, lineage, audit, identity, secrets, network.
 * Severity escalates with the workload profile (production, sensitive, regulated).
 */
import type { Finding } from '../../types';
import { escalate, makeFinding, type RuleContext, type ValidationRule } from './types';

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
    out.push(...networkInfrastructureFindings(graph, profile, privateLink.length > 0));
    return out;
  },
};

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

  for (const v of graph.ofType('vnet')) {
    if (v.props.nsgOnSubnets === false) {
      out.push(makeFinding('network', `nsg:${v.node.id}`, 'warning', 'security', {
        title: 'Subnets without network security groups',
        what: `${v.label} has subnets with no network security group.`,
        why: 'Without NSGs any resource in the VNet can reach any other on any port, and a VNet-injected workspace will not deploy without them on its subnets.',
        fix: `Attach NSGs to every subnet of ${v.label}.`,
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
        title: 'No explicit outbound path for clusters',
        what: `${names(noPublicIp)} runs clusters with no public IP in your VNet, but the design has no NAT gateway or firewall.`,
        why: 'Clusters still open outbound connections to the Databricks control plane and package repositories. Azure is retiring implicit default outbound access, so the path has to be explicit or clusters can fail to start.',
        fix: 'Add a NAT gateway on the workspace subnets, or route them through Azure Firewall.',
        suggestedComponents: ['nat-gateway', 'azure-firewall'],
        nodeIds: noPublicIp.map((w) => w.node.id),
        tags: ['network'],
      }));
    } else {
      out.push(makeFinding('network', 'egress-path', 'passed', 'operations', {
        title: 'Explicit outbound path for clusters',
        what: 'Clusters leave the VNet through a NAT gateway or firewall.',
        why: 'A stable, explicit egress keeps clusters starting and gives one IP that partners can allow-list.',
        tags: ['network'],
      }));
    }
  }

  if (sensitive && injected.length) {
    if (!graph.has('egress-control')) {
      out.push(makeFinding('network', 'egress-filter', escalate(profile.regulated, 'recommendation', 'warning'), 'security', {
        title: 'Outbound traffic from clusters is not filtered',
        what: 'Classic compute can reach any address on the internet.',
        why: 'Code on a cluster can send sensitive data anywhere. Filtering egress closes the main exfiltration path and logs every outbound connection.',
        fix: 'Route the workspace subnets through Azure Firewall with user-defined routes, allowing only the Databricks endpoints and approved destinations.',
        suggestedComponents: ['azure-firewall'],
        tags: ['network'],
      }));
    } else {
      out.push(makeFinding('network', 'egress-filter', 'passed', 'security', {
        title: 'Cluster egress filtered',
        what: 'Outbound traffic from classic compute goes through a firewall.',
        why: 'Only approved destinations are reachable, and connections are logged.',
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
        title: 'Serverless compute cannot reach private storage',
        what: `Storage is reached through private endpoints, but ${names(serverless)} run on serverless compute, outside your VNet.`,
        why: 'Once public network access on the storage account is disabled, serverless compute needs its own private endpoints to read and write it.',
        fix: 'Add a serverless network connectivity configuration (NCC) with private endpoints to ADLS (dfs and blob).',
        suggestedComponents: ['databricks-ncc'],
        nodeIds: serverless.map((n) => n.node.id),
        tags: ['network'],
      }));
    }
    if (sensitive && !graph.has('serverless-egress-control')) {
      out.push(makeFinding('network', 'serverless-egress', 'recommendation', 'security', {
        title: 'Serverless egress is unrestricted',
        what: `${names(serverless)} can reach any internet destination.`,
        why: 'Serverless compute does not pass through your firewall. A serverless network policy is the equivalent control for it.',
        fix: 'Attach an NCC and set its serverless network policy to restricted, allowing only approved destinations.',
        suggestedComponents: ['databricks-ncc'],
        tags: ['network'],
      }));
    }
  }

  // People and systems need a way in to private-only workspaces and endpoints.
  const routedToOnPrem = graph.has('hybrid-network') || graph.ofType('databricks-workspace').some((w) => String(w.props.onPremConnectivity ?? 'none') !== 'none');
  for (const w of graph.ofType('databricks-workspace').filter((x) => x.props.publicNetworkAccess === 'disabled')) {
    if (!routedToOnPrem && !graph.has('admin-access')) {
      out.push(makeFinding('network', `reach:${w.node.id}`, 'warning', 'operations', {
        title: 'Nobody can open the private workspace',
        what: `${w.label} has public access disabled, and the design has no ExpressRoute, VPN or Bastion.`,
        why: 'With public access off, the workspace UI and APIs are reachable only from networks connected to its front-end private endpoint.',
        fix: 'Add an ExpressRoute or VPN gateway so corporate users reach the VNet, or Azure Bastion with a jump VM for administrators.',
        suggestedComponents: ['expressroute-gateway', 'vpn-gateway', 'bastion'],
        nodeIds: [w.node.id],
        tags: ['network'],
      }));
    }
  }

  if (hasPrivateLink && routedToOnPrem) {
    if (!graph.has('hybrid-dns')) {
      out.push(makeFinding('network', 'hybrid-dns', 'recommendation', 'maintainability', {
        title: 'On-premises clients cannot resolve private endpoints',
        what: 'The design connects to the datacentre and uses private endpoints, but nothing forwards privatelink.* DNS queries from on-premises.',
        why: 'On-premises DNS keeps resolving public addresses, so users and tools in the datacentre fail once public access is disabled.',
        fix: 'Add an Azure DNS Private Resolver in the hub and conditional forwarders on the on-premises DNS servers.',
        suggestedComponents: ['dns-private-resolver'],
        tags: ['network'],
      }));
    } else {
      out.push(makeFinding('network', 'hybrid-dns', 'passed', 'maintainability', {
        title: 'Private endpoints resolvable from on-premises',
        what: 'A DNS Private Resolver answers privatelink.* queries forwarded from the datacentre.',
        why: 'Users and on-prem systems reach private services by their normal names.',
        tags: ['network'],
      }));
    }
  }

  const gateways = graph.withCapability('hybrid-network');
  if (gateways.length && profile.onPremSources) {
    for (const w of injected.filter((x) => String(x.props.onPremConnectivity ?? 'none') === 'none')) {
      out.push(makeFinding('network', `route:${w.node.id}`, 'recommendation', 'maintainability', {
        title: 'Workspace not routed to the datacentre',
        what: `${names(gateways)} is in the design, but ${w.label} has on-premises connectivity set to none.`,
        why: 'Classic compute in the workspace then has no route to on-prem sources, even though the gateway exists.',
        fix: `Set “Private connectivity to on-premises” on ${w.label} to match the gateway (ExpressRoute or VPN), and peer its VNet to the hub with gateway transit.`,
        nodeIds: [w.node.id],
        tags: ['network'],
      }));
    }
  }
  return out;
}

export const securityRules: ValidationRule[] = [governanceRule, identityRule, secretsRule, networkRule];
