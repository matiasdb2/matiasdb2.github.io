import { expect, test } from '@playwright/test';

const html = (page: import('@playwright/test').Page) => page.locator('html');

/** Both themes, the saved choice, and System mode following the system setting. */
test('theme choice is saved, applied before paint and does not touch the design', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?sample=reference');
  await expect(page.getByTestId('canvas-node')).toHaveCount(35);

  const choose = async (label: 'System' | 'Light' | 'Dark') => {
    await page.getByRole('button', { name: /^Theme:/ }).click();
    await page.getByRole('menuitemradio', { name: label }).click();
  };

  await choose('Dark');
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  // The diagram is not remounted or reset by a theme change.
  await expect(page.getByTestId('canvas-node')).toHaveCount(35);

  await page.reload();
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByTestId('canvas-node')).toHaveCount(35);

  await choose('Light');
  await expect(html(page)).toHaveAttribute('data-theme', 'light');

  // System mode follows the system setting, including changes while the page is open.
  await page.emulateMedia({ colorScheme: 'dark' });
  await choose('System');
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
});

test('both themes render the site pages @mobile', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Architecture Studio');
  await page.getByRole('button', { name: /^Theme:/ }).click();
  await page.getByRole('menuitemradio', { name: 'Dark' }).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: /^Theme:/ }).click();
  await page.getByRole('menuitemradio', { name: 'Light' }).click();
  await expect(html(page)).toHaveAttribute('data-theme', 'light');
});
