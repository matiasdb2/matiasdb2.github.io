import { expect, test } from '@playwright/test';

/** Right-sized reference design for the Easy SharePoint scenario (mirrors scenario-tiers.test.ts). */
const node = (id: string, type: string, x: number, props: Record<string, unknown> = {}) => ({ id, type, position: { x, y: 0 }, props });
const sharepointDesign = JSON.stringify({
  format: 'architecture-studio',
  architecture: {
    schemaVersion: 2,
    name: 'Finance spreadsheets',
    mode: 'guided',
    scenarioId: 'easy-sharepoint-finance',
    settings: { environments: ['prod'] },
    nodes: [
      node('src', 'source-sharepoint', 0),
      node('lc', 'lakeflow-connect', 220, { connector: 'sharepoint', tables: 25, hoursPerDay: 0.5 }),
      node('adls', 'adls', 440, { capacityTB: 0.1, transactionsMillions: 1 }),
      node('sc', 'serverless-compute', 660, { dbuPerHour: 4, hoursPerDay: 0.5 }),
      node('delta', 'delta-lake', 880),
      node('wh', 'dbsql-warehouse', 1100, { size: '2XS', maxClusters: 1, hoursPerDay: 1 }),
      node('pbi', 'power-bi', 1320, { creators: 2, viewers: 10 }),
      node('jobs', 'lakeflow-jobs', 660, { jobs: 1 }),
      node('ws', 'databricks-workspace', 880),
      node('uc', 'unity-catalog', 1100),
      node('entra', 'entra-id', 1320),
    ],
    edges: [
      ['src', 'lc'], ['lc', 'adls'], ['adls', 'sc'], ['sc', 'delta'], ['delta', 'wh'], ['wh', 'pbi'],
      ['jobs', 'sc'], ['ws', 'sc'], ['ws', 'wh'], ['uc', 'delta'], ['uc', 'wh'], ['entra', 'uc'],
    ].map(([source, target], i) => ({ id: `e${i}`, source, target })),
  },
});

test('the scenario library groups scenarios by difficulty and filters them', async ({ page }) => {
  await page.goto('/scenarios');
  for (const tier of ['Easy', 'Medium', 'Hard']) await expect(page.getByRole('heading', { level: 2, name: tier, exact: true })).toBeVisible();
  // Only the first level starts open; the others expand on demand.
  const medium = page.getByRole('button', { name: 'Medium', exact: true });
  await expect(medium).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('heading', { level: 3, name: 'Finance Spreadsheets to Power BI' })).toBeVisible();
  await expect(page.getByRole('heading', { level: 3, name: 'On-Premises ERP Reporting' })).toHaveCount(0);
  await medium.click();
  await expect(page.getByRole('heading', { level: 3, name: 'On-Premises ERP Reporting' })).toBeVisible();
  await page.getByRole('button', { name: 'Expand all levels' }).click();
  await expect(page.getByRole('button', { name: 'Hard', exact: true })).toHaveAttribute('aria-expanded', 'true');
  await page.getByRole('group', { name: 'Filter by difficulty' }).getByRole('link', { name: 'Easy', exact: true }).click();
  await expect(page).toHaveURL(/level=easy/);
  await expect(page.getByRole('heading', { level: 2, name: 'Medium', exact: true })).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 3, name: 'Finance Spreadsheets to Power BI' })).toBeVisible();
});

test('a finished Easy design lists what an enterprise version would add', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?scenario=easy-sharepoint-finance');
  await expect(page.getByTestId('next-decision')).toBeVisible();

  await page.setInputFiles('input[aria-label="Import architecture JSON"]', { name: 'sharepoint.json', mimeType: 'application/json', buffer: Buffer.from(sharepointDesign) });
  await page.getByRole('dialog', { name: /Import/ }).getByRole('button', { name: 'Open design' }).click();
  await expect(page.getByTestId('canvas-node')).toHaveCount(11);

  await page.getByRole('tab', { name: 'Brief' }).click();
  const done = page.getByTestId('scenario-complete');
  await expect(done).toContainText('All scenario requirements are met');
  const notes = done.getByRole('list', { name: 'Enterprise notes' });
  await expect(notes).toContainText('Private networking');
  await expect(notes).toContainText('Source control and automated deployment');
  await expect(page.getByTestId('status-score')).toHaveAccessibleName(/^Score (9\d|100) of 100/);

  // Validation explains the controls this workload does not need; Cost splits who bills.
  await page.getByRole('tab', { name: 'Validation' }).click();
  await expect(page.getByTestId('not-required')).toContainText('Private Link');
  await page.getByRole('tab', { name: 'Cost' }).click();
  await expect(page.getByRole('region', { name: 'By who bills' })).toContainText('Databricks');
  await expect(page.getByText('Controlling spend')).toBeVisible();
});

test('Meridian Bank states what may leave the datacentre, by kind of data', async ({ page }) => {
  await page.goto('/scenarios?id=financial-governed-platform');
  const table = page.getByTestId('data-boundary');
  await expect(table.getByRole('row', { name: /Private Banking client records/ })).toContainText('Stays on-premises');
  await expect(table.getByRole('row', { name: /Retail Banking records/ })).toContainText('May leave');
  await expect(table.getByRole('row', { name: /Tokenisation keys/ })).toContainText('Not decided');
});

test('free mode: a preset fills the assumptions, and the AZ-104 lens adds notes', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?sample=reference');
  await page.getByRole('tab', { name: 'Brief' }).click();
  await page.getByRole('combobox', { name: 'Workload preset' }).selectOption({ label: 'Regulated hybrid' });
  await expect(page.getByTestId('assumptions')).toContainText('Residency: only masked or aggregated data leaves');
  // Every value stays editable; editing one turns the preset into a custom profile.
  await page.getByText('Edit assumptions').click();
  await page.getByRole('checkbox', { name: 'Lineage required' }).uncheck();
  await expect(page.getByRole('combobox', { name: 'Workload preset' })).toHaveValue('');

  await page.getByRole('button', { name: 'Find' }).click();
  await page.getByRole('textbox', { name: 'Find a component' }).fill('adls');
  await page.getByRole('listbox', { name: 'Matching components' }).getByRole('option').first().click();
  await page.getByRole('tab', { name: /Inspect/ }).click();
  await page.getByRole('tab', { name: 'learn' }).click();
  await expect(page.getByTestId('az104-note')).toHaveCount(0);
  await page.getByRole('checkbox', { name: 'Show AZ-104 notes' }).check();
  await expect(page.getByTestId('az104-note')).toContainText('Configure Azure Storage redundancy');
  await expect(page.getByText(/not exam preparation/)).toBeVisible();
});
