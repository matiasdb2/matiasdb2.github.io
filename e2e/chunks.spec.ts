import { expect, test, type Page } from '@playwright/test';

/** The names of the script files a page has asked for so far. */
function scripts(page: Page) {
  const seen: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('.js')) seen.push(r.url().split('/').pop()!); });
  return (name: string) => seen.some((f) => f.startsWith(name));
}

test('large libraries load only where they are used', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const loaded = scripts(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(loaded('react-flow')).toBe(false);
  await page.goto('/studio?sample=reference');
  await expect(page.locator('.react-flow')).toBeVisible();
  expect(loaded('react-flow')).toBe(true);
  expect(loaded('CategoryChart')).toBe(false);
});

test('the Cost tab works without its chart when the chart cannot load', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.route('**/CategoryChart-*.js', (r) => r.abort());
  await page.goto('/studio?sample=reference');
  await page.getByRole('tab', { name: /^Cost/ }).click();
  await expect(page.getByText('The chart could not be loaded.')).toBeVisible();
  await expect(page.getByText('By component')).toBeVisible();
});

test('the Cost tab draws its chart', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?sample=reference');
  await page.getByRole('tab', { name: /^Cost/ }).click();
  await expect(page.locator('.recharts-bar-rectangle').first()).toBeVisible();
});
