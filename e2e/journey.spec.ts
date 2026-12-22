import { expect, test } from '@playwright/test';

test('guided design journey: scenario → build → validate → cost → score → export', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Architecture Studio');

  // Pick a scenario from the library and start the guided design.
  await page.getByRole('link', { name: 'Scenarios', exact: true }).first().click();
  await page.getByRole('link', { name: 'Read the brief' }).first().click();
  await page.getByRole('button', { name: /Start guided design/ }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.getByTestId('next-decision')).toBeVisible();

  // Add components from the library.
  const library = page.getByLabel('Component library');
  for (const name of ['Azure Data Lake Storage Gen2', 'Azure Databricks Workspace', 'Databricks Classic Compute']) {
    await library.getByRole('button', { name: `Add ${name}` }).click();
  }
  await expect(page.getByTestId('canvas-node')).toHaveCount(3);

  // Connect compute → ADLS by dragging between handles.
  const nodes = page.getByTestId('canvas-node');
  const from = nodes.nth(2).locator('.react-flow__handle-right.source');
  const to = nodes.nth(0).locator('.react-flow__handle-left.target');
  await page.waitForTimeout(500); // fit-view animation
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator('.react-flow__edge')).toHaveCount(1);

  // Configure: select ADLS and change retention.
  await nodes.nth(0).click({ position: { x: 30, y: 12 } });
  await expect(page.getByRole('tab', { name: 'Inspect' })).toHaveAttribute('aria-selected', 'true');
  // Retention starts unset: it is a workload decision, not a default.
  await page.getByRole('button', { name: 'Set a value' }).click();
  await page.locator('#prop-retentionYears').fill('7');

  // Validate: errors exist because governance, ingestion etc. are missing.
  await page.getByRole('button', { name: 'Validate' }).click();
  await expect(page.getByTestId('finding-error').first()).toBeVisible();
  await expect(page.getByTestId('requirement').first()).toBeVisible();

  // Cost and score.
  await page.getByRole('tab', { name: 'Cost' }).click();
  await expect(page.getByTestId('cost-total')).toContainText('$');
  await page.getByRole('tab', { name: 'Score' }).click();
  await expect(page.getByTestId('score-grade')).toBeVisible();

  // Undo / redo.
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByRole('button', { name: 'Redo' }).click();

  // Export JSON and Mermaid.
  for (const label of ['Architecture JSON', 'Mermaid diagram']) {
    await page.getByText('Export', { exact: true }).click();
    const download = page.waitForEvent('download');
    await page.getByRole('menuitem', { name: label }).click();
    expect((await download).suggestedFilename()).toMatch(/\.(json|mmd)$/);
  }

  // Draft survives a reload.
  await page.reload();
  await expect(page.getByTestId('canvas-node')).toHaveCount(3);
});

test('reference sample loads with no errors and deep links work', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?sample=reference');
  await expect(page.getByTestId('canvas-node')).toHaveCount(35);
  await expect(page.getByTestId('canvas-zone')).toHaveCount(8);
  await expect(page.getByRole('button', { name: /0 errors/ })).toBeVisible();
  await page.goto('/about');
  await expect(page.getByText('Matias Bertuzzi').first()).toBeVisible();
  // Experience, certifications and technologies are tabs.
  const tabs = page.getByRole('tablist', { name: 'Profile' });
  await expect(tabs.getByRole('tab', { name: 'Experience' })).toHaveAttribute('aria-selected', 'true');
  await tabs.getByRole('tab', { name: 'Certifications' }).click();
  await expect(page.getByRole('tabpanel', { name: 'Certifications' })).toContainText('Azure Solutions Architect Expert');
  await page.keyboard.press('ArrowRight');
  await expect(tabs.getByRole('tab', { name: 'Technologies' })).toBeFocused();
  await expect(page.getByRole('tabpanel', { name: 'Technologies' })).toContainText('Unity Catalog');
});

test('mobile studio uses bottom panels @mobile', async ({ page }) => {
  await page.goto('/studio?mode=free');
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Add Azure Data Lake Storage Gen2' }).click();
  await expect(page.getByTestId('canvas-node')).toHaveCount(1);
  await page.getByRole('navigation', { name: 'Studio panels' }).getByRole('button', { name: 'Cost' }).click();
  await expect(page.getByTestId('cost-total')).toBeVisible();
});
