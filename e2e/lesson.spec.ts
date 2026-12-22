import { expect, test } from '@playwright/test';

/**
 * The apprentice journey: an empty Studio offers a starting point, the lesson opens its own
 * example, every step is checked against the design, and the learner leaves into free build.
 */
test('the guided lesson checks each step against the design', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?mode=free');

  // The starting point is offered on an empty canvas and can be dismissed.
  const start = page.getByTestId('studio-start');
  await expect(start).toBeVisible();
  await start.getByRole('button', { name: /Build your first data pipeline/ }).click();

  // The lesson opens its own example: one source, nothing else.
  await expect(page.getByTestId('lesson-panel')).toBeVisible();
  await expect(page.getByTestId('lesson-strip')).toContainText('1/8');
  await expect(page.getByTestId('canvas-node')).toHaveCount(1);

  const nodes = page.getByTestId('canvas-node');
  const library = page.getByLabel('Component library');
  const feedback = page.getByTestId('lesson-feedback');
  const next = page.getByRole('button', { name: 'Next' });

  // 1. Find the source: the step passes only when the source is selected.
  await expect(next).toBeDisabled();
  await nodes.nth(0).click();
  await expect(feedback).toContainText('That is the source');
  await next.click();

  // 2. Keep the original.
  await library.getByRole('button', { name: 'Add Azure Data Lake Storage Gen2' }).click();
  await expect(feedback).toContainText('The lake keeps the raw files');
  await next.click();

  // 3. Ingest: Data Factory between the source and the lake, connected without dragging.
  await library.getByRole('button', { name: 'Add Azure Data Factory' }).first().click();
  const connect = async (from: number, to: number) => {
    await nodes.nth(from).click();
    await page.getByRole('tab', { name: 'Inspect' }).click();
    await page.getByRole('button', { name: /Connect to/ }).click();
    await expect(page.getByTestId('connect-banner')).toBeVisible();
    await nodes.nth(to).click();
    await expect(page.getByTestId('connect-banner')).toBeHidden();
  };
  // Nodes in order: 0 source, 1 lake, 2 Data Factory. Source → Data Factory → lake.
  await connect(0, 2);
  await connect(2, 1);
  await page.getByRole('tab', { name: 'Lesson' }).click();
  await expect(feedback).toContainText('Data now reaches the lake');
  await next.click();

  // 4-7. Transform, store, serve, report.
  const steps: [string, number, number][] = [
    ['Add Databricks Serverless Compute', 1, 3],
    ['Add Delta Lake', 3, 4],
    ['Add Databricks SQL Warehouse', 4, 5],
    ['Add Power BI', 5, 6],
  ];
  for (const [label, from, to] of steps) {
    await library.getByRole('button', { name: label }).first().click();
    await connect(from, to);
    await page.getByRole('tab', { name: 'Lesson' }).click();
    await expect(page.getByTestId('lesson-feedback')).toBeVisible();
    await next.click();
  }

  // 8. Review: explanatory, so it continues without claiming a check.
  await expect(feedback).toContainText('nothing is checked');
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByTestId('lesson-summary')).toBeVisible();
  await expect(page.getByTestId('lesson-summary')).toContainText('Delta Lake keeps the prepared tables');

  // Leaving keeps the design and returns to the brief.
  await page.getByRole('button', { name: 'Continue in free build' }).click();
  await expect(page.getByTestId('lesson-panel')).toBeHidden();
  await expect(page.getByTestId('lesson-strip')).toBeHidden();
  await expect(page.getByTestId('canvas-node')).toHaveCount(7);
  await expect(page.getByRole('tab', { name: 'Brief' })).toHaveAttribute('aria-selected', 'true');
});

test('the starting point can be dismissed and the library explains a service', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?mode=free');
  await page.getByTestId('studio-start').getByRole('button', { name: 'Dismiss the starting point' }).click();
  await expect(page.getByTestId('studio-start')).toBeHidden();

  // Search by task, not by product name.
  const library = page.getByLabel('Component library');
  await library.getByRole('textbox', { name: 'Search components' }).fill('store files');
  await expect(library.getByRole('button', { name: 'Add Azure Data Lake Storage Gen2' })).toBeVisible();

  // No match offers a way out instead of an empty column.
  await library.getByRole('textbox', { name: 'Search components' }).fill('zzzz');
  await expect(page.getByTestId('library-no-match')).toBeVisible();
  await page.getByTestId('library-no-match').getByRole('button', { name: 'Clear search' }).click();
  await expect(page.getByTestId('library-no-match')).toBeHidden();

  // Learn more explains a service without adding it.
  await library.getByRole('button', { name: 'Learn more about Azure Data Factory' }).first().click();
  const preview = page.getByTestId('component-preview');
  await expect(preview).toContainText('Azure Data Factory');
  await expect(preview).toContainText('Ingestion');
  await expect(page.getByTestId('canvas-node')).toHaveCount(0);
  await preview.getByRole('button', { name: 'Add to canvas' }).click();
  await expect(page.getByTestId('canvas-node')).toHaveCount(1);
});
