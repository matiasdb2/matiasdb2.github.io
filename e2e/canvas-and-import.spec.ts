import { expect, test } from '@playwright/test';

/** Real pointer interactions on the canvas: no local-storage shortcuts. */

test('a node is selectable with a real click at fit-to-view zoom', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?sample=reference');
  await expect(page.getByTestId('canvas-node')).toHaveCount(35);
  // The whole 35-node design is in view, so boxes are small. Click the Key Vault node itself.
  const kv = page.getByTestId('canvas-node').filter({ hasText: /^Key Vault/ });
  await expect(kv).toHaveCount(1);
  await kv.click();
  await page.getByRole('tab', { name: /Inspect/ }).click();
  await expect(page.getByRole('heading', { name: 'Azure Key Vault' })).toBeVisible();
  await page.getByRole('button', { name: 'Remove component' }).click();
  await expect(page.getByTestId('canvas-node')).toHaveCount(34);
});

test('Find selects and centres a component', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?sample=reference');
  await page.getByRole('button', { name: 'Find' }).click();
  await page.getByRole('textbox', { name: 'Find a component' }).fill('bastion');
  await page.getByRole('listbox', { name: 'Matching components' }).getByRole('option').first().click();
  await page.getByRole('tab', { name: /Inspect/ }).click();
  await expect(page.getByRole('heading', { name: /Bastion/ })).toBeVisible();
});

test('a long text note is never silently clipped', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?mode=free');
  await page.getByRole('button', { name: 'Text' }).click();
  const note = page.getByTestId('canvas-text').last();
  await note.getByText('Label').dblclick();
  const editor = page.getByRole('textbox', { name: 'Annotation text' });
  await editor.fill('A long note that will not fit in the default box. '.repeat(6));
  await editor.press('Enter');
  const more = page.getByTestId('canvas-text-more');
  await expect(more).toBeVisible();
  await more.click();
  await expect(more).toHaveCount(0);
});

const unknownFile = JSON.stringify({
  format: 'architecture-studio',
  architecture: {
    schemaVersion: 1,
    name: 'Has an unknown component',
    nodes: [
      { id: 'x', type: 'future-service', position: { x: 0, y: 0 }, props: { tier: 'gold' } },
      { id: 'l', type: 'adls', position: { x: 300, y: 0 }, props: {} },
    ],
    edges: [{ id: 'e', source: 'x', target: 'l' }],
    profile: { retentionYears: 0 },
  },
});

test('import previews changes, keeps unknown components and can be cancelled', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?sample=reference');
  await expect(page.getByTestId('canvas-node')).toHaveCount(35);
  const file = { name: 'unknown.json', mimeType: 'application/json', buffer: Buffer.from(unknownFile) };

  // Cancel leaves the current design untouched.
  await page.setInputFiles('input[aria-label="Import architecture JSON"]', file);
  const dialog = page.getByRole('dialog', { name: /Import/ });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId('import-unsupported')).toContainText('future-service');
  await expect(dialog).toContainText('Workload retention 0');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByTestId('canvas-node')).toHaveCount(35);

  // Continue keeps the unknown component as a placeholder.
  await page.setInputFiles('input[aria-label="Import architecture JSON"]', file);
  await page.getByRole('dialog', { name: /Import/ }).getByRole('button', { name: 'Open design' }).click();
  await expect(page.getByTestId('canvas-node')).toHaveCount(1);
  await expect(page.getByTestId('canvas-node-unsupported')).toHaveCount(1);
});

test('the legend toggle stays clickable with the side panel open', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?sample=reference');
  await expect(page.getByTestId('canvas-node')).toHaveCount(35);
  await expect(page.getByRole('complementary', { name: 'Side panel' })).toBeVisible();
  const legend = page.getByLabel('Edge legend');
  const status = page.getByLabel('Design status');
  const a = (await legend.boundingBox())!;
  const b = (await status.boundingBox())!;
  const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  expect(overlap).toBe(false);

  // A real click, not a programmatic one: nothing may cover the button.
  await page.getByRole('button', { name: 'Hide legend' }).click();
  await expect(legend).toBeHidden();
  await page.getByRole('button', { name: /Legend/ }).click();
  await expect(legend).toBeVisible();
});
