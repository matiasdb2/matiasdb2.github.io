import { expect, test } from '@playwright/test';

/**
 * The non-canvas routes into a design: the outline lists every component and connection,
 * a connection explains itself and leads back to either end, adding from the library is
 * announced, and saved work is offered first on an empty canvas.
 */
test('the outline reaches a connection, explains it and returns to its source', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?mode=free');
  await page.getByTestId('studio-start').getByRole('button', { name: /Explore an example/ }).click();

  await page.getByRole('tab', { name: 'Inspect' }).click();
  const outline = page.getByTestId('design-outline');
  await expect(outline).toBeVisible();

  // A data connection from the outline: what moves, what keeps the data, what is not shown.
  await outline.getByRole('button', { name: /→ .*data$/ }).first().click();
  const connection = page.getByTestId('connection-inspector');
  await expect(connection).toContainText('Data movement');
  await expect(connection).toContainText('What moves?');
  await expect(connection).toContainText('not a record of a run');
  // Both ends are marked on the canvas with text, not colour alone.
  await expect(page.getByTestId('endpoint-badge')).toHaveText(['from', 'to'], { ignoreCase: true, useInnerText: true });

  // Back to the source, then its own connections list leads to the same kind of view.
  await connection.getByRole('button', { name: /Select the source/ }).click();
  await expect(page.getByRole('tab', { name: 'Configure' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to outline' }).click();
  await expect(outline).toBeVisible();
});

test('adding from the library is announced and does not stack components', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?mode=free');
  await page.getByTestId('studio-start').getByRole('button', { name: 'Start with a blank canvas' }).click();

  const library = page.getByLabel('Component library');
  await library.getByRole('button', { name: 'Add Azure Data Lake Storage Gen2' }).click();
  await expect(page.getByTestId('library-status')).toHaveText('Added Azure Data Lake Storage Gen2. It is selected on the canvas.');
  await library.getByRole('button', { name: 'Add Power BI' }).click();

  const boxes = await page.getByTestId('canvas-node').evaluateAll((els) => els.map((e) => e.getBoundingClientRect()).map((r) => ({ x: r.x, y: r.y, w: r.width, h: r.height })));
  expect(boxes).toHaveLength(2);
  const [a, b] = boxes;
  const overlap = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  expect(overlap).toBe(false);
});

test('an empty canvas offers to resume the last saved design', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  page.on('dialog', (d) => d.accept());
  await page.goto('/studio?mode=free');
  await page.getByTestId('studio-start').getByRole('button', { name: /Explore an example/ }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByTestId('save-state')).toContainText('Saved');

  // Clear the canvas; the starting point comes back with Resume first.
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await page.getByRole('menuitem', { name: 'New blank canvas' }).click();
  await expect(page.getByTestId('canvas-node')).toHaveCount(0);
  // The draft is written 300 ms after a change; wait for it before reloading.
  await expect.poll(() => page.evaluate(() => (JSON.parse(localStorage.getItem('as.draft.v1') ?? '{}').nodes ?? [1]).length)).toBe(0);
  await page.evaluate(() => sessionStorage.removeItem('as.studio.startDismissed'));
  await page.reload();
  const start = page.getByTestId('studio-start');
  await expect(start.getByRole('button', { name: /^Resume/ })).toBeVisible();
  await start.getByRole('button', { name: /^Resume/ }).click();
  await expect(page.getByTestId('canvas-node').first()).toBeVisible();
  await expect(start).toBeHidden();
});
