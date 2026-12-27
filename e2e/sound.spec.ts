import { expect, test, type Page } from '@playwright/test';

/** Counts the notes the page starts, without needing an audio device. */
async function countNotes(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { notes: number };
    w.notes = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...a) { w.notes += 1; return start.apply(this, a); };
  });
  return () => page.evaluate(() => (window as unknown as { notes: number }).notes);
}

test('Story Mode sounds play on an action, and the button turns them off for good', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const notes = await countNotes(page);
  await page.goto('/story');
  await page.getByRole('link', { name: /^Play: From here to there/ }).click();
  const dialogue = page.getByTestId('dialogue');
  await expect(dialogue).toBeVisible();
  expect(await notes()).toBe(0); // nothing plays before the player does something
  await dialogue.getByRole('button', { name: 'Next' }).click();
  expect(await notes()).toBeGreaterThan(0);

  const button = page.getByRole('button', { name: 'Sound' });
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  const before = await notes();
  await dialogue.getByRole('button', { name: 'Skip' }).or(dialogue.getByRole('button', { name: 'Start' })).click();
  await page.getByRole('button', { name: 'Submit design' }).click();
  await expect(page.getByTestId('story-result')).toBeVisible();
  expect(await notes()).toBe(before);

  await page.reload();
  await expect(page.getByRole('button', { name: 'Sound' })).toHaveAttribute('aria-pressed', 'false');
});

test('Settings turns the sound off, and Reduce motion stops the Story Mode animations', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('radiogroup', { name: 'Sound' }).locator('label', { hasText: 'Off' }).click();
  await dialog.getByRole('radiogroup', { name: 'Motion' }).locator('label', { hasText: 'Reduce' }).click();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await page.goto('/story?level=L01');
  await expect(page.getByRole('button', { name: 'Sound' })).toHaveAttribute('aria-pressed', 'false');
  expect(await page.getByTestId('dialogue').evaluate((e) => getComputedStyle(e).animationName)).toBe('none');
});
