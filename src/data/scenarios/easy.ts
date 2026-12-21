import type { Scenario, ScenarioRequirement, WorkloadProfile } from '../../types';

/**
 * Easy scenarios: one or two sources, ELT into Delta, a SQL warehouse and Power BI.
 * No networking, streaming, sensitive data or second environment. What an enterprise
 * version would add is listed by the shared enterprise notes once the brief is met.
 */

const EASY_PROFILE: WorkloadProfile = {
  production: true,
  streaming: false,
  onPremSources: false,
  sensitiveData: false,
  regulated: false,
  selfServiceBI: true,
  dataQuality: false,
  lineage: false,
  auditability: false,
  separationOfDuties: false,
  aiWorkloads: false,
  seasonalPeaks: false,
  requiredEnvironments: 1,
  retentionYears: 0,
  peakIngressMBps: 0,
  dailyBatchTB: 0.001,
  streamingLatencySeconds: 0,
  criticality: 'low',
  regionalOutage: 'tolerate',
  residency: 'none',
};

const EASY_SECURITY = ['No sensitive or personal data', 'Report users sign in with their Microsoft Entra ID accounts'];

/** The ELT steps every Easy scenario shares after ingestion. */
function eltCore(budget: number, report: string): ScenarioRequirement[] {
  return [
    {
      id: 'transform',
      title: 'Clean and shape the data',
      description: 'Raw tables are cleaned and joined into tables that the report can use.',
      kind: 'functional',
      priority: 'must',
      check: { type: 'all', checks: [{ type: 'capability', capability: 'spark-compute' }, { type: 'capability', capability: 'table-format' }] },
      tags: ['processing', 'storage'],
      guidance: 'Ingested data lands as raw tables. A common layout is bronze (as ingested), silver (cleaned) and gold (ready for reporting). Something has to run that transformation, and the result needs a table format that supports updates.',
      exploreCategories: ['processing', 'storage'],
      candidates: [
        { type: 'serverless-compute', note: 'Runs notebooks or SQL with no cluster to manage, and costs nothing while idle.' },
        { type: 'lakeflow-pipelines', note: 'Declarative pipelines that define each table from the one before it.' },
        { type: 'delta-lake', note: 'The table format for the bronze, silver and gold tables.' },
      ],
    },
    {
      id: 'catalog',
      title: 'Register the tables in a catalog',
      description: 'Tables are registered in Unity Catalog so that users and tools can find them.',
      kind: 'functional',
      priority: 'must',
      check: { type: 'all', checks: [{ type: 'capability', capability: 'databricks-workspace' }, { type: 'capability', capability: 'catalog' }] },
      tags: ['governance', 'catalog'],
      guidance: 'Managed ingestion and SQL warehouses write to and read from Unity Catalog. It also decides who can read which table.',
      exploreCategories: ['governance', 'processing'],
      candidates: [
        { type: 'databricks-workspace', note: 'Where pipelines, notebooks and warehouses run.' },
        { type: 'unity-catalog', note: 'Catalog, schemas and table permissions.' },
      ],
    },
    {
      id: 'report',
      title: report,
      description: 'Power BI reads the gold tables through a SQL endpoint.',
      kind: 'functional',
      priority: 'must',
      check: { type: 'all', checks: [{ type: 'path', from: 'table-format', to: 'sql-serving' }, { type: 'path', from: 'sql-serving', to: 'bi' }] },
      tags: ['bi', 'serving'],
      guidance: 'Power BI should not read files or ETL clusters directly. It connects to a SQL endpoint over the curated tables.',
      exploreCategories: ['analytics'],
      candidates: [
        { type: 'dbsql-warehouse', note: 'A serverless SQL warehouse; the smallest size is enough here.' },
        { type: 'power-bi', note: 'Import mode refreshes once a day after the load.' },
      ],
    },
    {
      id: 'schedule',
      title: 'Run the load on a schedule',
      description: 'The load runs by itself every day, and a failed run is reported.',
      kind: 'operational',
      priority: 'should',
      check: { type: 'capability', capability: 'orchestration' },
      tags: ['orchestration'],
      guidance: 'Ingestion, transformation and the report refresh should run in order without anyone starting them by hand.',
      exploreCategories: ['orchestration'],
      candidates: [{ type: 'lakeflow-jobs', note: 'Schedules the tasks in order and can email the owner when one fails.' }],
    },
    {
      id: 'budget',
      title: `Within the ${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(budget)}/month budget`,
      description: 'Illustrative estimated run-rate.',
      kind: 'non-functional',
      priority: 'must',
      check: { type: 'budget' },
      tags: ['cost', 'budget'],
      guidance: 'Default sizes in the Studio suit a mid-sized company. Size each component for this workload: report users, warehouse hours per day, and data volume.',
      exploreCategories: [],
      candidates: [],
    },
  ];
}

export const sharepointFinanceScenario: Scenario = {
  id: 'easy-sharepoint-finance',
  title: 'Finance Spreadsheets to Power BI',
  industry: 'Professional services',
  difficulty: 'Easy',
  summary: 'Load the finance team’s SharePoint spreadsheets and lists into the lakehouse and publish one monthly Power BI report.',
  context:
    'Larkspur Consulting tracks budgets, actuals and project codes in Excel files and SharePoint lists maintained by a four-person finance team. Every month someone copies them into one workbook by hand. They want the files loaded automatically and a Power BI report the partners can open.',
  existingInfrastructure: ['SharePoint Online site for the finance team', 'Microsoft Entra ID', 'Power BI Pro for 12 users'],
  objectives: ['Stop the manual copy into one workbook', 'One trusted monthly finance report'],
  functionalRequirements: ['Ingest the SharePoint files and lists', 'Clean and combine budget and actuals', 'Power BI report for the partners'],
  nonFunctionalRequirements: ['Refreshed once a day'],
  constraints: ['One part-time data engineer', 'Azure and Azure Databricks only', 'Keep it simple'],
  budget: { monthlyUSD: 1000, note: 'Illustrative monthly run-rate for a single environment.' },
  workloads: ['Daily load of about 20 files and 5 lists', 'Twelve report users'],
  dataVolumes: [
    { label: 'Files and lists', value: '~25' },
    { label: 'Total size', value: '< 1 GB' },
    { label: 'Report users', value: '12' },
  ],
  securityGovernance: EASY_SECURITY,
  successCriteria: ['All mandatory requirements satisfied', 'Within budget', 'Report refreshes without manual steps'],
  profile: EASY_PROFILE,
  requirements: [
    {
      id: 'ingest',
      title: 'Ingest the SharePoint files and lists',
      description: 'Files and lists land in the lakehouse every day.',
      kind: 'functional',
      priority: 'must',
      check: { type: 'all', checks: [{ type: 'path', from: 'data-source', to: 'saas-ingestion' }, { type: 'path', from: 'saas-ingestion', to: 'lake-storage' }] },
      tags: ['ingestion', 'saas'],
      guidance: 'SharePoint is a Microsoft 365 service reached through an API. A managed connector avoids writing and maintaining Graph API code.',
      exploreCategories: ['sources', 'ingestion', 'storage'],
      candidates: [
        { type: 'source-sharepoint', note: 'The SharePoint site, with Entra ID authentication.' },
        { type: 'lakeflow-connect', note: 'Managed SharePoint connector; set the connector to SharePoint.' },
        { type: 'adls', note: 'The storage account behind the lakehouse tables.' },
      ],
    },
    ...eltCore(1000, 'Monthly finance report in Power BI'),
  ],
};

export const sqlSalesScenario: Scenario = {
  id: 'easy-sql-sales',
  title: 'Sales Reporting from an Azure SQL Database',
  industry: 'Wholesale',
  difficulty: 'Easy',
  summary: 'Copy the order tables from an Azure SQL Database into the lakehouse each night and report on sales in Power BI.',
  context:
    'Northgate Supplies runs its order system on an Azure SQL Database. Managers run reports directly against it, which slows the application during the day. They want the order data copied to the lakehouse overnight and the reports moved to Power BI.',
  existingInfrastructure: ['Azure SQL Database (order system)', 'Microsoft Entra ID', 'Power BI Pro for 20 users'],
  objectives: ['Take reporting load off the order database', 'Daily sales report by product and customer'],
  functionalRequirements: ['Copy 8 order tables nightly', 'Daily sales report'],
  nonFunctionalRequirements: ['Data is at most one day old'],
  constraints: ['Small IT team', 'Azure and Azure Databricks only', 'No changes to the order application'],
  budget: { monthlyUSD: 1200, note: 'Illustrative monthly run-rate for a single environment.' },
  workloads: ['Nightly copy of 8 tables', 'Twenty report users'],
  dataVolumes: [
    { label: 'Tables', value: '8' },
    { label: 'Database size', value: '~40 GB' },
    { label: 'New orders per day', value: '~3,000' },
  ],
  securityGovernance: EASY_SECURITY,
  successCriteria: ['All mandatory requirements satisfied', 'Within budget', 'No reports run against the order database'],
  profile: EASY_PROFILE,
  requirements: [
    {
      id: 'ingest',
      title: 'Copy the order tables every night',
      description: 'Order tables land in the lakehouse without querying the application during the day.',
      kind: 'functional',
      priority: 'must',
      check: { type: 'all', checks: [{ type: 'path', from: 'data-source', to: 'batch-ingestion' }, { type: 'path', from: 'batch-ingestion', to: 'lake-storage' }] },
      tags: ['ingestion', 'batch'],
      guidance: 'A database source can be copied in full each night or incrementally. A managed connector or a copy tool both work at this size.',
      exploreCategories: ['sources', 'ingestion', 'storage'],
      candidates: [
        { type: 'source-sqlserver', note: 'Set it to run in the cloud with Entra ID authentication.' },
        { type: 'lakeflow-connect', note: 'Managed SQL Server connector that reads only the changes.' },
        { type: 'adf', note: 'Copy activity that runs on a schedule.' },
        { type: 'adls', note: 'The storage account behind the lakehouse tables.' },
      ],
    },
    ...eltCore(1200, 'Daily sales report in Power BI'),
  ],
};

export const sftpFilesScenario: Scenario = {
  id: 'easy-sftp-files',
  title: 'Partner Delivery Files',
  industry: 'Logistics',
  difficulty: 'Easy',
  summary: 'Pick up the CSV files a delivery partner drops on SFTP each night and report on delivery times in Power BI.',
  context:
    'Fairway Freight uses a partner for last-mile delivery. The partner uploads one CSV file per depot to an SFTP server each night. Operations managers want a report of on-time deliveries by depot that they open every morning.',
  existingInfrastructure: ['SFTP server hosted in Azure', 'Microsoft Entra ID', 'Power BI Pro for 8 users'],
  objectives: ['Morning report of on-time deliveries by depot'],
  functionalRequirements: ['Ingest only the new CSV files each night', 'Daily delivery report'],
  nonFunctionalRequirements: ['Report ready by 7:00'],
  constraints: ['One data analyst who knows SQL', 'Azure and Azure Databricks only'],
  budget: { monthlyUSD: 800, note: 'Illustrative monthly run-rate for a single environment.' },
  workloads: ['About 30 CSV files per night', 'Eight report users'],
  dataVolumes: [
    { label: 'Files per night', value: '~30' },
    { label: 'Rows per night', value: '~60,000' },
    { label: 'Report users', value: '8' },
  ],
  securityGovernance: EASY_SECURITY,
  successCriteria: ['All mandatory requirements satisfied', 'Within budget', 'A file is never loaded twice'],
  profile: EASY_PROFILE,
  requirements: [
    {
      id: 'ingest',
      title: 'Ingest only the new files',
      description: 'Each night’s files are loaded once, and files already loaded are skipped.',
      kind: 'functional',
      priority: 'must',
      check: { type: 'all', checks: [{ type: 'path', from: 'data-source', to: 'file-ingestion' }, { type: 'path', from: 'file-ingestion', to: 'lake-storage' }] },
      tags: ['ingestion', 'files'],
      guidance: 'Incremental file ingestion keeps track of the files it has already processed, so you never have to.',
      exploreCategories: ['sources', 'ingestion', 'storage'],
      candidates: [
        { type: 'source-sftp', note: 'The partner’s SFTP server.' },
        { type: 'auto-loader', note: 'Incremental file ingestion that remembers which files it has loaded.' },
        { type: 'adls', note: 'The storage account behind the lakehouse tables.' },
      ],
    },
    ...eltCore(800, 'Morning delivery report in Power BI'),
  ],
};

export const salesforcePipelineScenario: Scenario = {
  id: 'easy-salesforce-pipeline',
  title: 'Sales Pipeline from Salesforce',
  industry: 'Software',
  difficulty: 'Easy',
  summary: 'Bring Salesforce opportunities and accounts into the lakehouse and build a weekly pipeline report.',
  context:
    'Brightline Software’s sales team works in Salesforce. Leadership wants a weekly pipeline report that combines opportunities with the targets the finance team sets, which Salesforce reports cannot do on their own.',
  existingInfrastructure: ['Salesforce Sales Cloud', 'Microsoft Entra ID', 'Power BI Pro for 15 users'],
  objectives: ['Weekly pipeline report against targets'],
  functionalRequirements: ['Ingest opportunities, accounts and users from Salesforce', 'Weekly pipeline report'],
  nonFunctionalRequirements: ['Refreshed once a day'],
  constraints: ['No custom code against the Salesforce API', 'Azure and Azure Databricks only'],
  budget: { monthlyUSD: 1000, note: 'Illustrative monthly run-rate for a single environment.' },
  workloads: ['Daily load of 6 Salesforce objects', 'Fifteen report users'],
  dataVolumes: [
    { label: 'Salesforce objects', value: '6' },
    { label: 'Opportunities', value: '~25,000' },
    { label: 'Report users', value: '15' },
  ],
  securityGovernance: EASY_SECURITY,
  successCriteria: ['All mandatory requirements satisfied', 'Within budget', 'No custom API code'],
  profile: EASY_PROFILE,
  requirements: [
    {
      id: 'ingest',
      title: 'Ingest the Salesforce objects',
      description: 'Opportunities, accounts and users land in the lakehouse every day.',
      kind: 'functional',
      priority: 'must',
      check: { type: 'all', checks: [{ type: 'path', from: 'data-source', to: 'saas-ingestion' }, { type: 'path', from: 'saas-ingestion', to: 'lake-storage' }] },
      tags: ['ingestion', 'saas'],
      guidance: 'SaaS APIs have rate limits and incremental cursors. A managed connector handles both.',
      exploreCategories: ['sources', 'ingestion', 'storage'],
      candidates: [
        { type: 'source-salesforce', note: 'Salesforce, with OAuth authentication.' },
        { type: 'lakeflow-connect', note: 'Managed Salesforce connector; set the connector to Salesforce.' },
        { type: 'adls', note: 'The storage account behind the lakehouse tables.' },
      ],
    },
    ...eltCore(1000, 'Weekly pipeline report in Power BI'),
  ],
};

export const restApiScenario: Scenario = {
  id: 'easy-rest-api',
  title: 'Daily Weather Data from a Public API',
  industry: 'Agriculture',
  difficulty: 'Easy',
  summary: 'Call a public weather API once a day, store the history in the lakehouse and chart it against crop yields in Power BI.',
  context:
    'Tallgrass Growers keeps crop yields per field in a spreadsheet. Agronomists want to compare yields with daily rainfall and temperature for each field, using a free public weather API that needs no key.',
  existingInfrastructure: ['Public weather REST API (no authentication)', 'Microsoft Entra ID', 'Power BI Pro for 6 users'],
  objectives: ['Daily weather history per field', 'Yield versus weather report'],
  functionalRequirements: ['Call the API once a day for 40 fields', 'Keep the full history', 'Yield versus weather report'],
  nonFunctionalRequirements: ['A failed call is retried'],
  constraints: ['The API has no managed connector', 'Azure and Azure Databricks only'],
  budget: { monthlyUSD: 700, note: 'Illustrative monthly run-rate for a single environment.' },
  workloads: ['One API call per field per day', 'Six report users'],
  dataVolumes: [
    { label: 'Fields', value: '40' },
    { label: 'Rows per day', value: '40' },
    { label: 'Report users', value: '6' },
  ],
  securityGovernance: EASY_SECURITY,
  successCriteria: ['All mandatory requirements satisfied', 'Within budget', 'History is never overwritten'],
  profile: EASY_PROFILE,
  requirements: [
    {
      id: 'ingest',
      title: 'Call the API every day',
      description: 'A small piece of code calls the API for each field and appends the result to a table.',
      kind: 'functional',
      priority: 'must',
      check: { type: 'all', checks: [{ type: 'path', from: 'data-source', to: 'spark-compute' }, { type: 'capability', capability: 'orchestration' }] },
      tags: ['ingestion', 'api'],
      guidance: 'With no managed connector, ingestion is a short notebook or function that calls the API, run on a schedule.',
      exploreCategories: ['sources', 'processing', 'orchestration'],
      candidates: [
        { type: 'source-rest-api', note: 'Set authentication to none: the API is public.' },
        { type: 'serverless-compute', note: 'Runs the notebook that calls the API.' },
        { type: 'lakeflow-jobs', note: 'Runs the notebook every morning and retries a failed call.' },
      ],
    },
    ...eltCore(700, 'Yield versus weather report in Power BI'),
  ],
};

export const EASY_SCENARIOS: Scenario[] = [sharepointFinanceScenario, sqlSalesScenario, sftpFilesScenario, salesforcePipelineScenario, restApiScenario];
