import { expect, test, type Page } from '@playwright/test';
import { SITE_ES } from '../src/i18n/site-es';

const language = (page: Page, name: 'English' | 'Español') => page.getByTestId('language-switch').getByRole('button', { name });
const header = (page: Page) => page.getByRole('banner');

/** The text on the page that is still English: a text with a known translation, or a sentence with English words. */
async function englishLeft(page: Page) {
  const texts = await page.evaluate(() => {
    const out: string[] = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const el = walk.currentNode.parentElement!;
      if (!el.closest('script, style, noscript, [lang=en]')) out.push(walk.currentNode.textContent!.trim());
    }
    for (const el of document.querySelectorAll('[aria-label], [title], [placeholder]')) {
      if (el.closest('[lang=en]')) continue;
      for (const a of ['aria-label', 'title', 'placeholder']) out.push(el.getAttribute(a)?.trim() ?? '');
    }
    return [...new Set(out)];
  });
  return texts.filter((t) => (SITE_ES[t] !== undefined && SITE_ES[t] !== t) || /(?<![\w-])(the|and|with|your|this|that|are|from|which|when|every)(?![\w-])/i.test(t.replace('AI/BI dashboards and Genie', '')));
}

test('the language switch is left of Settings in the top bar, and changes the whole site', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  await expect(language(page, 'English')).toHaveAttribute('aria-pressed', 'true');
  const at = (await page.getByTestId('language-switch').boundingBox())!;
  const settings = (await header(page).getByRole('button', { name: 'Settings' }).boundingBox())!;
  expect(at.x + at.width).toBeLessThanOrEqual(settings.x);
  expect(settings.x - (at.x + at.width)).toBeLessThan(20);

  await language(page, 'Español').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(header(page).getByRole('link', { name: 'Escenarios' })).toBeVisible();
  await expect(header(page).getByRole('button', { name: 'Configuración' })).toBeVisible();
  // The choice stays on the next visit.
  await page.goto('/about');
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await language(page, 'English').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(header(page).getByRole('link', { name: 'Scenarios' })).toBeVisible();
});

test('changing the language keeps the design in the Studio', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/studio?sample=reference');
  await expect(page.locator('.react-flow__node').first()).toBeVisible();
  const nodes = await page.locator('.react-flow__node').count();
  await language(page, 'Español').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page.locator('.react-flow__node')).toHaveCount(nodes);
  await expect(page.getByRole('tab', { name: /^Validación/ })).toBeVisible();
});

test.describe('in Spanish', () => {
  test.use({ locale: 'es-AR' });

  for (const path of ['/', '/scenarios', '/scenarios?level=hard', '/about', '/feedback', '/story', '/story?level=L01']) {
    test(`no English is left on ${path}`, async ({ page }, info) => {
      test.skip(info.project.name !== 'desktop');
      await page.goto(path);
      await expect(page.locator('main')).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('lang', 'es');
      expect(await englishLeft(page)).toEqual([]);
    });
  }

  test('no English is left on a scenario and its panels in the Studio', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    await page.goto('/studio?sample=reference');
    await expect(page.locator('.react-flow__node').first()).toBeVisible();
    for (const tab of [/^Consigna/, /^Validación/, /^Costo/, /^Puntaje/]) {
      await page.getByRole('tab', { name: tab }).click();
      expect(await englishLeft(page), String(tab)).toEqual([]);
    }
    await page.getByTestId('canvas-node').filter({ hasText: 'medallion' }).first().click();
    expect(await englishLeft(page), 'configure').toEqual([]);
    await page.getByRole('tab', { name: 'aprender' }).click();
    expect(await englishLeft(page), 'learn').toEqual([]);
  });

  test('a level shows its boxes and settings in Spanish', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    await page.goto('/story?level=L01');
    await expect(page.locator('.react-flow__node', { hasText: 'Exportación de caja' })).toHaveCount(1);
  });

  test('the switch and Settings fit on a phone @mobile', async ({ page }) => {
    await page.goto('/studio?sample=reference');
    await expect(language(page, 'Español')).toBeInViewport({ ratio: 1 });
    await expect(header(page).getByRole('button', { name: 'Configuración' })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
