import { expect, test, type Locator, type Page } from '@playwright/test';

/** Moves with Tab (or Shift+Tab) until the element has focus, as a keyboard user would. */
async function tabTo(page: Page, target: Locator, key = 'Tab') {
  for (let i = 0; i < 80; i += 1) {
    if (await target.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press(key);
  }
  throw new Error('The element cannot be reached with the keyboard');
}

test('level 1 can be won with only the keyboard', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/story?level=L01');
  await expect(page.getByTestId('dialogue')).toBeVisible();
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('Enter');
  await expect(page.getByTestId('dialogue')).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

  await tabTo(page, page.getByRole('button', { name: 'Add Azure Data Lake Storage Gen2' }));
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('canvas-node')).toHaveCount(2);
  await tabTo(page, page.locator('.react-flow__node').filter({ hasText: 'Till export' }));
  await page.keyboard.press('Enter');
  await tabTo(page, page.getByRole('button', { name: /^Connect to/ }));
  await page.keyboard.press('Enter');
  // Focus goes to the other component, and Enter connects them.
  await expect(page.locator('.react-flow__node').filter({ hasText: 'ADLS' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.react-flow__edge')).toHaveCount(1);
  await expect(page.getByTestId('connect-banner')).toBeHidden();

  await tabTo(page, page.getByRole('button', { name: 'Submit design' }), 'Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('story-result')).toContainText('Grade S');
  await expect(page.getByRole('button', { name: 'Next level' })).toBeFocused();
});

test('arrow keys move between Goals and Inspect', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/story?level=L01');
  await page.getByTestId('dialogue').getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('tab', { name: 'Goals' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Inspect' })).toBeFocused();
  await expect(page.getByRole('tabpanel', { name: 'Inspect' })).toBeVisible();
});

test('on a phone, a sheet takes the focus, and Escape closes it and gives the focus back @mobile', async ({ page }) => {
  await page.goto('/story?level=L01');
  await page.getByTestId('dialogue').getByRole('button', { name: 'Skip' }).click();
  const goals = page.getByRole('button', { name: 'Goals' });
  await goals.click();
  const sheet = page.getByRole('dialog', { name: 'Goals' });
  await expect(sheet.getByRole('button', { name: 'Close' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(goals).toBeFocused();
});

test('Free Mode: "Connect to…" also works with the keyboard', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?mode=free');
  await page.getByRole('button', { name: 'Add Azure Data Lake Storage Gen2' }).click();
  await page.getByRole('button', { name: 'Add Delta Lake' }).click();
  await expect(page.getByTestId('canvas-node')).toHaveCount(2);
  await page.locator('.react-flow__node').first().focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: /^Connect to/ }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(page.locator('.react-flow__edge')).toHaveCount(1);
});
