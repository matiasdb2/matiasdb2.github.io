import { expect, test, type Page } from '@playwright/test';

const dialog = (page: Page) => page.getByRole('dialog');
const pick = (page: Page, option: string) => dialog(page).locator('label', { hasText: new RegExp(`^${option}$`) }).click();

test('Settings: language, theme and motion apply at once and survive a reload', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(dialog(page).getByRole('heading', { name: 'Settings' })).toBeVisible();

  await pick(page, 'Español');
  await expect(dialog(page).getByRole('heading', { name: 'Configuración' })).toBeVisible();
  await expect(dialog(page)).toHaveAttribute('lang', 'es');
  await expect(dialog(page).getByRole('radio', { name: 'Español' })).toBeChecked();
  // Free Mode and the rest of the page stay in English.
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await pick(page, 'Oscuro');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await pick(page, 'Reducir');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');

  await dialog(page).getByRole('button', { name: 'Cerrar' }).click();
  await expect(dialog(page)).toBeHidden();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduce');
  await page.getByRole('button', { name: 'Configuración' }).click();
  await expect(dialog(page).getByRole('radio', { name: 'Reducir' })).toBeChecked();

  // Back to the defaults; Escape closes the dialog.
  await pick(page, 'Según el sistema');
  await expect(page.locator('html')).not.toHaveAttribute('data-motion', 'reduce');
  await pick(page, 'English');
  await expect(dialog(page).getByRole('heading', { name: 'Settings' })).toBeVisible();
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
