/**
 * Optional AZ-104 learning lens: links Studio components and findings to the skills listed in the
 * Microsoft Learn AZ-104 study guide (skills measured as of April 17, 2026, checked December 2026).
 *
 * Only skills the study guide names are used, quoted as written there. Services it does not list
 * (Key Vault, ExpressRoute, VPN Gateway, Terraform, Databricks itself) have no note. This is a
 * learning aid, not exam preparation: the Studio covers a small part of AZ-104.
 */
import { tr } from '../i18n/site';

export type Az104Group = 'identity' | 'storage' | 'compute' | 'networking' | 'monitoring';

export const AZ104_GROUPS: Record<Az104Group, string> = {
  identity: tr('Manage Azure identities and governance'),
  storage: tr('Implement and manage storage'),
  compute: tr('Deploy and manage Azure compute resources'),
  networking: tr('Implement and manage virtual networking'),
  monitoring: tr('Monitor and maintain Azure resources'),
};

export const AZ104_STUDY_GUIDE = 'https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-104';

export const AZ104_SCOPE_NOTE =
  tr('Links Studio topics to skills in the Microsoft Learn AZ-104 study guide (skills measured as of April 17, 2026). The Studio covers only part of AZ-104: most Azure administration tasks, such as virtual machines, App Service and backup vaults, are not on a data architecture canvas. These notes are not exam preparation and say nothing about an exam score.');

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
    skills: [tr('Create users and groups'), tr('Assign roles at different scopes'), tr('Interpret access assignments')],
    why: tr('Unity Catalog grants and workspace access refer to Entra groups, and Azure roles on the storage account and workspace are assigned at a management group, subscription, resource group or resource scope.'),
  },
  adls: {
    group: 'storage',
    skills: [tr('Configure Azure Storage redundancy'), tr('Configure Azure Storage firewalls and virtual networks'), tr('Manage access keys'), tr('Configure blob lifecycle management'), tr('Configure soft delete for blobs and containers')],
    why: tr('The lake is a storage account. Its redundancy, network rules, keys and lifecycle policies are the same settings an Azure administrator manages on any account.'),
  },
  vnet: {
    group: 'networking',
    skills: [tr('Create and configure virtual networks and subnets'), tr('Create and configure virtual network peering'), tr('Configure user-defined routes')],
    why: tr('Hub-and-spoke designs peer the Databricks spoke to a hub and route its traffic through shared services.'),
  },
  'databricks-workspace': {
    group: 'networking',
    skills: [tr('Create and configure virtual networks and subnets'), tr('Create and configure network security groups (NSGs) and application security groups')],
    why: tr('VNet injection places classic compute in two delegated subnets of your virtual network, each with a network security group.'),
  },
  'private-link': {
    group: 'networking',
    skills: [tr('Configure private endpoints for Azure PaaS'), tr('Configure Azure DNS')],
    why: tr('Private endpoints give storage and the workspace private addresses, and name resolution must return those addresses for the traffic to stay private.'),
  },
  bastion: {
    group: 'networking',
    skills: [tr('Implement Azure Bastion')],
    why: tr('Administrators reach private resources without public IP addresses on them.'),
  },
  'azure-firewall': {
    group: 'networking',
    skills: [tr('Configure user-defined routes')],
    why: tr('Traffic only passes through the firewall when route tables on the subnets send it there.'),
  },
  'nat-gateway': {
    group: 'networking',
    skills: [tr('Configure public IP addresses')],
    why: tr('A NAT gateway gives outbound traffic from private subnets a fixed public IP address that partners can allow-list.'),
  },
  'azure-monitor': {
    group: 'monitoring',
    skills: [tr('Configure log settings in Azure Monitor'), tr('Query and analyze logs in Azure Monitor'), tr('Set up alert rules, action groups, and alert processing rules in Azure Monitor')],
    why: tr('Diagnostic settings send platform logs to a workspace, and alerts reach people only through action groups.'),
  },
  bicep: {
    group: 'compute',
    skills: [tr('Automate deployment of resources by using Azure Resource Manager (ARM) templates or Bicep files')],
    why: tr('The Azure resources around the platform are deployed from Bicep files instead of by hand.'),
  },
};

/** Finding id prefixes (`rule:key`) and the skill they exercise. The first match wins. */
const AZ104_FINDINGS: [string, Az104Note][] = [
  ['identity:scope', { group: 'identity', skills: [tr('Assign roles at different scopes'), tr('Interpret access assignments')], why: tr('A role assigned at subscription scope applies to every resource in it, not only the data platform.') }],
  ['budget:', { group: 'identity', skills: [tr('Manage costs by using alerts, budgets, and Azure Advisor recommendations')], why: tr('Azure budgets send alerts; they do not stop spending.') }],
  ['governance:storage-', { group: 'storage', skills: [tr('Manage access keys'), tr('Create and use shared access signature (SAS) tokens')], why: tr('Anyone with an account key or a SAS token can read the files directly, without going through Unity Catalog.') }],
  ['resilience:zone-only', { group: 'storage', skills: [tr('Configure Azure Storage redundancy')], why: tr('Zone-redundant storage survives a datacentre failure, not the loss of a region.') }],
  ['residency:geo', { group: 'storage', skills: [tr('Configure Azure Storage redundancy')], why: tr('Geo-redundant options copy data to the paired region.') }],
  ['retention:lifecycle', { group: 'storage', skills: [tr('Configure blob lifecycle management')], why: tr('Lifecycle rules move or delete blobs by age.') }],
  ['network:nsg', { group: 'networking', skills: [tr('Create and configure network security groups (NSGs) and application security groups'), tr('Evaluate effective security rules in NSGs')], why: tr('Subnet rules decide what can reach the compute.') }],
  ['network:route', { group: 'networking', skills: [tr('Configure user-defined routes')], why: tr('Route tables decide whether traffic goes through the firewall.') }],
  ['network:egress-path', { group: 'networking', skills: [tr('Configure user-defined routes')], why: tr('Route tables decide whether traffic goes through the firewall.') }],
  ['network:dns', { group: 'networking', skills: [tr('Configure Azure DNS')], why: tr('Private endpoints only work when names resolve to their private addresses.') }],
  ['network:pl-', { group: 'networking', skills: [tr('Configure private endpoints for Azure PaaS')], why: tr('Each private endpoint targets one service and sub-resource.') }],
  ['network:private', { group: 'networking', skills: [tr('Configure private endpoints for Azure PaaS')], why: tr('Private endpoints keep traffic to PaaS services on the private network.') }],
  ['network:public', { group: 'networking', skills: [tr('Configure private endpoints for Azure PaaS'), tr('Configure Azure Storage firewalls and virtual networks')], why: tr('Public network access is a setting on each service.') }],
  ['monitoring:diagnostics', { group: 'monitoring', skills: [tr('Configure log settings in Azure Monitor')], why: tr('Platform logs are only collected when a diagnostic setting sends them somewhere.') }],
  ['monitoring:retention', { group: 'monitoring', skills: [tr('Configure log settings in Azure Monitor')], why: tr('Log retention is set on the workspace and tables.') }],
  ['monitoring:', { group: 'monitoring', skills: [tr('Set up alert rules, action groups, and alert processing rules in Azure Monitor')], why: tr('An alert rule notifies people only through an action group.') }],
];

export function az104ForComponent(type: string): Az104Note | undefined {
  return AZ104_COMPONENTS[type];
}

export function az104ForFinding(id: string): Az104Note | undefined {
  return AZ104_FINDINGS.find(([prefix]) => id.startsWith(prefix))?.[1];
}
