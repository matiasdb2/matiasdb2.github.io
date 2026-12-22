import { expect, test, type Page } from '@playwright/test';

// A first visit: nothing in localStorage, so the tour opens by itself.
test.use({ storageState: { cookies: [], origins: [] } });

async function walkThrough(page: Page) {
  const tour = page.getByTestId('studio-tour');
  await expect(tour).toContainText('Welcome to the Studio');
  await tour.getByRole('button', { name: 'Start the tour' }).click();
  await expect(tour).toContainText('Step 2 of');
  for (let i = 0; i < 12 && !(await tour.getByRole('button', { name: 'Start designing' }).isVisible()); i++) {
    await tour.getByRole('button', { name: 'Next' }).click();
  }
  await tour.getByRole('button', { name: 'Start designing' }).click();
  await expect(tour).toHaveCount(0);
}

test('the Studio tour opens on the first visit and can be replayed', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?mode=free');
  const tour = page.getByRole('dialog', { name: 'Welcome to the Studio' });
  await expect(tour).toBeVisible();
  await expect(tour.getByRole('button', { name: 'Start the tour' })).toBeFocused();
  await walkThrough(page);

  // Seen once, it stays closed on the next visit.
  await page.reload();
  await expect(page.getByTestId('canvas-node')).toHaveCount(0);
  await expect(page.getByTestId('studio-tour')).toHaveCount(0);

  // The toolbar button replays it; Escape closes it.
  await page.getByRole('button', { name: 'Tour' }).click();
  await expect(page.getByTestId('studio-tour')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('studio-tour')).toContainText('Choose a brief');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('studio-tour')).toHaveCount(0);
});

test('the Studio tour works on a phone @mobile', async ({ page }) => {
  await page.goto('/studio?mode=free');
  await walkThrough(page);
  await page.getByRole('button', { name: 'Library' }).click();
  await page.getByRole('button', { name: 'Add Azure Data Lake Storage Gen2' }).click();
  await expect(page.getByTestId('canvas-node')).toHaveCount(1);
});
