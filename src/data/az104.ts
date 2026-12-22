/**
 * Optional AZ-104 learning lens: links Studio components and findings to the skills listed in the
 * Microsoft Learn AZ-104 study guide (skills measured as of April 17, 2026, checked December 2026).
 *
 * Only skills the study guide names are used, quoted as written there. Services it does not list
 * (Key Vault, ExpressRoute, VPN Gateway, Terraform, Databricks itself) have no note. This is a
 * learning aid, not exam preparation: the Studio covers a small part of AZ-104.
 */

export type Az104Group = 'identity' | 'storage' | 'compute' | 'networking' | 'monitoring';

export const AZ104_GROUPS: Record<Az104Group, string> = {
  identity: 'Manage Azure identities and governance',
  storage: 'Implement and manage storage',
  compute: 'Deploy and manage Azure compute resources',
  networking: 'Implement and manage virtual networking',
  monitoring: 'Monitor and maintain Azure resources',
};

export const AZ104_STUDY_GUIDE = 'https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-104';

export const AZ104_SCOPE_NOTE =
  'Links Studio topics to skills in the Microsoft Learn AZ-104 study guide (skills measured as of April 17, 2026). The Studio covers only part of AZ-104: most Azure administration tasks, such as virtual machines, App Service and backup vaults, are not on a data architecture canvas. These notes are not exam preparation and say nothing about an exam score.';

export interface Az104Note {
  group: Az104Group;
  /** Skill names as the study guide writes them. */
  skills: string[];
  /** Why the skill matters in this architecture. */
  why: string;
}

export const AZ104_COMPONENTS: Record<string, Az104Note> = {
  'entra-id': {
    group: 'identity',
    skills: ['Create users and groups', 'Assign roles at different scopes', 'Interpret access assignments'],
    why: 'Unity Catalog grants and workspace access refer to Entra groups, and Azure roles on the storage account and workspace are assigned at a management group, subscription, resource group or resource scope.',
  },
  adls: {
    group: 'storage',
    skills: ['Configure Azure Storage redundancy', 'Configure Azure Storage firewalls and virtual networks', 'Manage access keys', 'Configure blob lifecycle management', 'Configure soft delete for blobs and containers'],
    why: 'The lake is a storage account. Its redundancy, network rules, keys and lifecycle policies are the same settings an Azure administrator manages on any account.',
  },
  vnet: {
    group: 'networking',
    skills: ['Create and configure virtual networks and subnets', 'Create and configure virtual network peering', 'Configure user-defined routes'],
    why: 'Hub-and-spoke designs peer the Databricks spoke to a hub and route its traffic through shared services.',
  },
  'databricks-workspace': {
    group: 'networking',
    skills: ['Create and configure virtual networks and subnets', 'Create and configure network security groups (NSGs) and application security groups'],
    why: 'VNet injection places classic compute in two delegated subnets of your virtual network, each with a network security group.',
  },
  'private-link': {
    group: 'networking',
    skills: ['Configure private endpoints for Azure PaaS', 'Configure Azure DNS'],
    why: 'Private endpoints give storage and the workspace private addresses, and name resolution must return those addresses for the traffic to stay private.',
  },
  bastion: {
    group: 'networking',
    skills: ['Implement Azure Bastion'],
    why: 'Administrators reach private resources without public IP addresses on them.',
  },
  'azure-firewall': {
    group: 'networking',
    skills: ['Configure user-defined routes'],
    why: 'Traffic only passes through the firewall when route tables on the subnets send it there.',
  },
  'nat-gateway': {
    group: 'networking',
    skills: ['Configure public IP addresses'],
    why: 'A NAT gateway gives outbound traffic from private subnets a fixed public IP address that partners can allow-list.',
  },
  'azure-monitor': {
    group: 'monitoring',
    skills: ['Configure log settings in Azure Monitor', 'Query and analyze logs in Azure Monitor', 'Set up alert rules, action groups, and alert processing rules in Azure Monitor'],
    why: 'Diagnostic settings send platform logs to a workspace, and alerts reach people only through action groups.',
  },
  bicep: {
    group: 'compute',
    skills: ['Automate deployment of resources by using Azure Resource Manager (ARM) templates or Bicep files'],
    why: 'The Azure resources around the platform are deployed from Bicep files instead of by hand.',
  },
};

/** Finding id prefixes (`rule:key`) and the skill they exercise. The first match wins. */
const AZ104_FINDINGS: [string, Az104Note][] = [
  ['identity:scope', { group: 'identity', skills: ['Assign roles at different scopes', 'Interpret access assignments'], why: 'A role assigned at subscription scope applies to every resource in it, not only the data platform.' }],
  ['budget:', { group: 'identity', skills: ['Manage costs by using alerts, budgets, and Azure Advisor recommendations'], why: 'Azure budgets send alerts; they do not stop spending.' }],
  ['governance:storage-', { group: 'storage', skills: ['Manage access keys', 'Create and use shared access signature (SAS) tokens'], why: 'Anyone with an account key or a SAS token can read the files directly, without going through Unity Catalog.' }],
  ['resilience:zone-only', { group: 'storage', skills: ['Configure Azure Storage redundancy'], why: 'Zone-redundant storage survives a datacentre failure, not the loss of a region.' }],
  ['residency:geo', { group: 'storage', skills: ['Configure Azure Storage redundancy'], why: 'Geo-redundant options copy data to the paired region.' }],
  ['retention:lifecycle', { group: 'storage', skills: ['Configure blob lifecycle management'], why: 'Lifecycle rules move or delete blobs by age.' }],
  ['network:nsg', { group: 'networking', skills: ['Create and configure network security groups (NSGs) and application security groups', 'Evaluate effective security rules in NSGs'], why: 'Subnet rules decide what can reach the compute.' }],
  ['network:route', { group: 'networking', skills: ['Configure user-defined routes'], why: 'Route tables decide whether traffic goes through the firewall.' }],
  ['network:egress-path', { group: 'networking', skills: ['Configure user-defined routes'], why: 'Route tables decide whether traffic goes through the firewall.' }],
  ['network:dns', { group: 'networking', skills: ['Configure Azure DNS'], why: 'Private endpoints only work when names resolve to their private addresses.' }],
  ['network:pl-', { group: 'networking', skills: ['Configure private endpoints for Azure PaaS'], why: 'Each private endpoint targets one service and sub-resource.' }],
  ['network:private', { group: 'networking', skills: ['Configure private endpoints for Azure PaaS'], why: 'Private endpoints keep traffic to PaaS services on the private network.' }],
  ['network:public', { group: 'networking', skills: ['Configure private endpoints for Azure PaaS', 'Configure Azure Storage firewalls and virtual networks'], why: 'Public network access is a setting on each service.' }],
  ['monitoring:diagnostics', { group: 'monitoring', skills: ['Configure log settings in Azure Monitor'], why: 'Platform logs are only collected when a diagnostic setting sends them somewhere.' }],
  ['monitoring:retention', { group: 'monitoring', skills: ['Configure log settings in Azure Monitor'], why: 'Log retention is set on the workspace and tables.' }],
  ['monitoring:', { group: 'monitoring', skills: ['Set up alert rules, action groups, and alert processing rules in Azure Monitor'], why: 'An alert rule notifies people only through an action group.' }],
];

export function az104ForComponent(type: string): Az104Note | undefined {
  return AZ104_COMPONENTS[type];
}

export function az104ForFinding(id: string): Az104Note | undefined {
  return AZ104_FINDINGS.find(([prefix]) => id.startsWith(prefix))?.[1];
}
