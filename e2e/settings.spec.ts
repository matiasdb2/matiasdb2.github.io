import { expect, test, type Page } from '@playwright/test';

const dialog = (page: Page) => page.getByRole('dialog');
const pick = (page: Page, option: string) => dialog(page).locator('label', { hasText: new RegExp(`^${option}$`) }).click();

test('Settings: theme and motion apply at once and survive a reload', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Settings' })).toBeVisible();

  await pick(page, 'Dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await pick(page, 'Reduce');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');

  await dialog(page).getByRole('button', { name: 'Close' }).click();
  await expect(dialog(page)).toBeHidden();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(dialog(page).getByRole('radio', { name: 'Reduce' })).toBeChecked();

  // Back to the defaults; Escape closes the dialog.
  await pick(page, 'Follow the system');
  await expect(page.locator('html')).not.toHaveAttribute('data-motion', 'reduce');
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toBeHidden();
});

test.describe('first visit from a Spanish browser', () => {
  test.use({ locale: 'es-AR' });
  test('Settings opens in Spanish on a phone @mobile', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Configuración' }).click();
    await expect(dialog(page).getByRole('heading', { name: 'Configuración' })).toBeVisible();
    await expect(dialog(page).getByRole('button', { name: 'Cerrar' })).toBeInViewport();
  });
});
