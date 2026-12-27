import { expect, test, type Page } from '@playwright/test';

/** Drag a connection from one canvas node's right handle to another's left handle. */
async function connect(page: Page, from: string, to: string) {
  const nodes = page.getByTestId('canvas-node');
  const a = (await nodes.filter({ hasText: from }).locator('.react-flow__handle-right.source').boundingBox())!;
  const b = (await nodes.filter({ hasText: to }).locator('.react-flow__handle-left.target').boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
  await page.mouse.up();
}

/** Play L01 to the end with the given interface text. */
async function playLevel1(page: Page, text: { play: RegExp; next: string; start: string; submit: string; passed: string; nextLevel: string; library: string; add: string; box: string }) {
  await page.getByRole('link', { name: text.play }).click();
  const dialogue = page.getByTestId('dialogue');
  await expect(dialogue).toBeVisible();
  await dialogue.getByRole('button', { name: text.next }).click();
  await dialogue.getByRole('button', { name: text.next }).click();
  await dialogue.getByRole('button', { name: text.start }).click();
  await expect(dialogue).toBeHidden();

  // Only the level's palette is offered.
  const library = page.getByLabel(text.library);
  await expect(library.getByRole('button', { name: new RegExp(`^${text.add} `) })).toHaveCount(2);
  await library.getByRole('button', { name: `${text.add} Azure Data Lake Storage Gen2` }).click();
  await expect(page.getByTestId('canvas-node')).toHaveCount(2);
  await page.waitForTimeout(500); // fit-view animation
  await connect(page, text.box, 'ADLS');
  await expect(page.locator('.react-flow__edge')).toHaveCount(1);

  await page.getByRole('button', { name: text.submit }).click();
  const result = page.getByTestId('story-result');
  await expect(result.getByRole('heading', { name: text.passed })).toBeVisible();
  await expect(result).toContainText('100/100');
  await result.getByRole('button', { name: text.nextLevel }).click();
  await expect(page).toHaveURL(/level=L02/);
}

test('the homepage menu opens Free Mode and Story Mode', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/');
  const menu = page.getByTestId('mode-menu');
  await menu.getByRole('link', { name: 'Open a blank canvas' }).click();
  await expect(page).toHaveURL(/\/studio$/);
  await expect(page.getByLabel('Component library')).toBeVisible();
  await page.goto('/');
  await menu.getByRole('link', { name: 'Play Story Mode' }).click();
  await expect(page.getByTestId('story-map').getByRole('heading', { level: 1 })).toHaveText('Story Mode');
  // Only level 1 is open on a first visit.
  await expect(page.getByRole('link', { name: /^Play: / })).toHaveCount(1);
});

test('Story Mode: level 1 end to end in English, and the progress is kept', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/story');
  await playLevel1(page, { play: /Play: From here to there/, next: 'Next', start: 'Start', submit: 'Submit design', passed: 'Level passed', nextLevel: 'Next level', library: 'Component library', add: 'Add', box: 'Till export' });
  await expect(page.getByTestId('story-level').getByRole('heading', { level: 1 })).toHaveText('Two files, one direction');

  // Free Mode's design is separate: the Studio did not receive the story diagram.
  await page.goto('/studio');
  await expect(page.getByTestId('canvas-node')).toHaveCount(0);

  await page.goto('/story');
  await expect(page.getByTestId('best-L01')).toHaveText('Best: S · 100/100');
  await expect(page.getByRole('link', { name: /^Play: Two files/ })).toBeVisible();
});

test.describe('in Spanish', () => {
  test.beforeEach(async ({ page }) => { await page.addInitScript(() => localStorage.setItem('as.lang', 'es')); });

  test('Story Mode: level 1 end to end in Spanish', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    await page.goto('/story');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.getByTestId('story-map').getByRole('heading', { level: 1 })).toHaveText('Modo Historia');
    await playLevel1(page, { play: /Jugar: De acá para allá/, next: 'Siguiente', start: 'Empezar', submit: 'Entregar diseño', passed: 'Nivel superado', nextLevel: 'Siguiente nivel', library: 'Biblioteca de componentes', add: 'Agregar', box: 'Exportación de caja' });
    // The rest of the site is in the same language.
    await page.goto('/about');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  });

  test('the budget uses the Spanish number format', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop');
    await page.addInitScript(() => {
      const levels = Object.fromEntries(Array.from({ length: 18 }, (_, i) => [`L${String(i + 1).padStart(2, '0')}`, { best: { score: 100, grade: 'S' } }]));
      localStorage.setItem('as.story.save', JSON.stringify({ schemaVersion: 1, playerName: 'Ada', currentLevel: 'L18', levels, settings: { locale: 'es' }, savedAt: new Date(0).toISOString() }));
    });
    await page.goto('/story?level=L19');
    await expect(page.getByTestId('story-budget')).toContainText('Presupuesto: US$1.000 por mes');
  });
});

test('a failed submission explains the required goal, and hints come one at a time', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.goto('/story?level=L01');
  await page.getByTestId('dialogue').getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('button', { name: 'Submit design' }).click();
  const result = page.getByTestId('story-result');
  await expect(result.getByRole('heading', { name: 'Not yet' })).toBeVisible();
  await expect(result).toContainText('The files still have nowhere to go.');
  await result.getByRole('button', { name: 'Keep editing' }).click();

  const goals = page.getByTestId('story-goals');
  await goals.getByRole('button', { name: 'Show a hint' }).click();
  await expect(page.getByTestId('story-hint')).toContainText('Hint 1 of 3');
  await goals.getByRole('button', { name: 'Show a hint' }).click();
  await expect(page.getByTestId('story-hint')).toContainText('Hint 2 of 3');
});

test('a save can be exported and loaded back', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  page.on('dialog', (d) => d.accept());
  await page.goto('/story');
  await page.getByRole('textbox', { name: 'Player name' }).fill('Rulo');
  await page.getByRole('textbox', { name: 'Player name' }).blur();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export save' }).click();
  const file = await (await download).path();

  await page.getByRole('button', { name: 'Start over' }).click();
  await page.getByRole('textbox', { name: 'Player name' }).fill('Someone else');
  await page.getByRole('textbox', { name: 'Player name' }).blur();

  await page.getByTestId('story-load-input').setInputFiles(file);
  await expect(page.getByRole('status')).toHaveText('Save loaded.');
  await expect(page.getByRole('textbox', { name: 'Player name' })).toHaveValue('Rulo');

  // A file that is not a save is rejected with a reason, and progress is kept.
  await page.getByTestId('story-load-input').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"nodes":[]}') });
  await expect(page.getByRole('status')).toHaveText('This file is not a Story Mode save.');
  await expect(page.getByRole('textbox', { name: 'Player name' })).toHaveValue('Rulo');
});

test('a level fits a phone: canvas, palette sheet and Submit @mobile', async ({ page }) => {
  await page.goto('/story?level=L01');
  await page.getByTestId('dialogue').getByRole('button', { name: 'Skip' }).click();
  await expect(page.getByRole('button', { name: 'Submit design' })).toBeInViewport();
  await page.getByRole('button', { name: 'Components' }).click();
  await page.getByLabel('Component library').getByRole('button', { name: 'Add Azure Data Lake Storage Gen2' }).click();
  await expect(page.getByTestId('canvas-node')).toHaveCount(2);
});

test('Chapter 2: the Layer setting appears in Story Mode, shows on the canvas, and level 6 can be won', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  // A player who has cleared Chapter 1.
  await page.addInitScript(() => {
    if (localStorage.getItem('as.story.save')) return;
    const best = { score: 100, grade: 'S' };
    const levels = Object.fromEntries(['L01', 'L02', 'L03', 'L04', 'L05'].map((id) => [id, { best }]));
    localStorage.setItem('as.story.save', JSON.stringify({ schemaVersion: 1, playerName: 'Ada', currentLevel: 'L05', levels, settings: { locale: 'en' }, savedAt: new Date(0).toISOString() }));
  });
  await page.goto('/story');
  await expect(page.getByTestId('story-rank')).toHaveText('Rookie');
  await page.getByRole('link', { name: /^Play: What the till really sent/ }).click();
  await page.getByTestId('dialogue').getByRole('button', { name: 'Skip' }).click();

  const nodes = page.getByTestId('canvas-node');
  const configure = async (layer: string | null, hours: string | null) => {
    if (layer) await page.getByLabel('Layer', { exact: true }).selectOption(layer);
    if (hours) await page.getByLabel(/^Running hours per day/).fill(hours);
  };
  await nodes.filter({ hasText: 'Sales table' }).click();
  await configure('bronze', null);
  await expect(nodes.filter({ hasText: 'Sales table' })).toContainText('bronze');

  // Adding a component selects it, so it can be named, configured and connected from the Inspector.
  const library = page.getByLabel('Component library');
  await library.getByRole('button', { name: 'Add Databricks Serverless Compute' }).click();
  await page.getByLabel('Display name').fill('Clean step');
  await configure(null, '1');
  await library.getByRole('button', { name: 'Add Delta Lake' }).click();
  await page.getByLabel('Display name').fill('Clean table');
  await configure('silver', null);
  const connectTo = async (from: string, to: string) => {
    await nodes.filter({ hasText: from }).click();
    await page.getByRole('button', { name: 'Connect to…' }).click();
    await nodes.filter({ hasText: to }).click();
  };
  await connectTo('Sales table', 'Clean step');
  await connectTo('Clean step', 'Clean table');

  await page.getByRole('button', { name: 'Submit design' }).click();
  const result = page.getByTestId('story-result');
  await expect(result.getByRole('heading', { name: 'Level passed' })).toBeVisible();
  await expect(result).toContainText('Grade S');

  // Free Mode does not offer the story-only setting.
  await page.goto('/studio');
  await library.getByRole('button', { name: 'Add Delta Lake' }).click();
  await expect(page.getByLabel(/^Medallion layers/)).toBeVisible();
  await expect(page.getByLabel('Layer', { exact: true })).toHaveCount(0);
});

test('Chapter 3: a pipeline with a quality rule replaces the Clean step and level 11 can be won', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.addInitScript(() => {
    if (localStorage.getItem('as.story.save')) return;
    const levels = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`L${String(i + 1).padStart(2, '0')}`, { best: { score: 100, grade: 'S' } }]));
    localStorage.setItem('as.story.save', JSON.stringify({ schemaVersion: 1, playerName: 'Ada', currentLevel: 'L10', levels, settings: { locale: 'en' }, savedAt: new Date(0).toISOString() }));
  });
  await page.goto('/story');
  await expect(page.getByTestId('story-rank')).toHaveText('Trainee');
  await page.getByRole('link', { name: /^Play: Minus three hundred thousand/ }).click();
  await page.getByTestId('dialogue').getByRole('button', { name: 'Skip' }).click();

  const nodes = page.getByTestId('canvas-node');
  const named = (name: string) => nodes.filter({ has: page.getByText(name, { exact: true }) });
  await named('Clean').click();
  await page.getByRole('button', { name: 'Remove component' }).click();
  await page.getByLabel('Component library').getByRole('button', { name: 'Add Lakeflow Declarative Pipelines' }).click();
  await page.getByLabel('Display name').fill('Checker');
  await page.getByLabel('When a row breaks a rule').selectOption('drop');
  await page.getByLabel(/^Running hours per day/).fill('1');
  for (const [from, to] of [['Raw data', 'Checker'], ['Checker', 'Clean data'], ['Daily job', 'Checker']]) {
    await named(from).click();
    await page.getByRole('button', { name: 'Connect to…' }).click();
    await named(to).click();
  }
  await page.getByRole('button', { name: 'Submit design' }).click();
  await expect(page.getByTestId('story-result')).toContainText('Grade S');
});

test('Chapter 4: a level with a budget shows the current cost, and level 19 can be won', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.addInitScript(() => {
    if (localStorage.getItem('as.story.save')) return;
    const levels = Object.fromEntries(Array.from({ length: 18 }, (_, i) => [`L${String(i + 1).padStart(2, '0')}`, { best: { score: 100, grade: 'S' } }]));
    localStorage.setItem('as.story.save', JSON.stringify({ schemaVersion: 1, playerName: 'Ada', currentLevel: 'L18', levels, settings: { locale: 'en' }, savedAt: new Date(0).toISOString() }));
  });
  await page.goto('/story');
  await page.getByRole('link', { name: /^Play: Eleven thousand dollars/ }).click();
  await page.getByTestId('dialogue').getByRole('button', { name: 'Skip' }).click();
  const budget = page.getByTestId('story-budget');
  await expect(budget).toContainText('Budget: US$1,000 a month');
  await expect(budget).toContainText(/Estimated cost: US\$11,\d{3} a month/);

  const node = (name: string) => page.getByTestId('canvas-node').filter({ has: page.getByText(name, { exact: true }) });
  for (const step of ['Load', 'Summarise']) {
    await node(step).click();
    await page.getByLabel('Compute type').selectOption('jobs');
    await page.getByLabel(/^Running hours per day/).fill('1');
  }
  await node('SQL Warehouse').click();
  await page.getByLabel('Cluster size').selectOption('2XS');
  await page.getByLabel(/^Active hours per day/).fill('4');
  await page.getByLabel(/^Auto stop after/).fill('10');
  await page.getByRole('button', { name: 'Submit design' }).click();
  await expect(page.getByTestId('story-result')).toContainText('Grade S');
});

test('Chapter 5: code goes from a repository through tests and a bundle, and level 25 can be won', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.addInitScript(() => {
    if (localStorage.getItem('as.story.save')) return;
    const levels = Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`L${String(i + 1).padStart(2, '0')}`, { best: { score: 100, grade: 'S' } }]));
    localStorage.setItem('as.story.save', JSON.stringify({ schemaVersion: 1, playerName: 'Ada', currentLevel: 'L24', levels, settings: { locale: 'en' }, savedAt: new Date(0).toISOString() }));
  });
  await page.goto('/story');
  await page.getByRole('link', { name: /^Play: Tomi’s first day/ }).click();
  await page.getByTestId('dialogue').getByRole('button', { name: 'Skip' }).click();

  const node = (name: string) => page.getByTestId('canvas-node').filter({ has: page.getByText(name, { exact: true }) });
  const connect = async (from: string, to: string) => {
    await node(from).click();
    await page.getByRole('button', { name: 'Connect to…' }).click();
    await node(to).click();
  };
  for (const [component, name] of [['Azure DevOps Repos', 'Code'], ['Azure DevOps Pipelines', 'Deploy'], ['Declarative Automation Bundles', 'Bundle']]) {
    await page.getByLabel('Component library').getByRole('button', { name: `Add ${component}` }).click();
    await page.getByLabel('Display name').fill(name);
    if (name === 'Code') await page.getByLabel(/^Basic users/).fill('5');
  }
  await connect('Code', 'Deploy');
  await connect('Deploy', 'Bundle');
  await connect('Bundle', 'Databricks Workspace');
  await connect('Till export · Córdoba', 'Shop files');
  await node('Daily pipeline').click();
  await page.getByLabel('When a row breaks a rule').selectOption('quarantine');
  await node('Daily job').click();
  await page.getByLabel(/^Run as service principal/).click();
  await page.getByRole('button', { name: 'Submit design' }).click();
  await expect(page.getByTestId('story-result')).toContainText('Grade S');
});

test('Chapter 6: the player chooses the environments, and level 27 can be won', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  await page.addInitScript(() => {
    if (localStorage.getItem('as.story.save')) return;
    const levels = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [`L${String(i + 1).padStart(2, '0')}`, { best: { score: 100, grade: 'S' } }]));
    localStorage.setItem('as.story.save', JSON.stringify({ schemaVersion: 1, playerName: 'Ada', currentLevel: 'L26', levels, settings: { locale: 'en' }, savedAt: new Date(0).toISOString() }));
  });
  await page.goto('/story');
  await page.getByRole('link', { name: /^Play: Eleven minutes/ }).click();
  await page.getByTestId('dialogue').getByRole('button', { name: 'Skip' }).click();

  const envs = page.getByTestId('story-environments');
  await expect(envs.getByLabel('prod')).toBeDisabled();
  await envs.getByLabel('dev').check();
  await envs.getByLabel('test').check();
  // The choice is part of the design: it survives a reload.
  await page.reload();
  await page.getByTestId('dialogue').getByRole('button', { name: 'Skip' }).click();
  await expect(envs.getByLabel('dev')).toBeChecked();

  const node = (name: string) => page.getByTestId('canvas-node').filter({ has: page.getByText(name, { exact: true }) });
  await node('Unity Catalog').click();
  await page.getByLabel('Catalog strategy').selectOption('per-environment');
  await node('Databricks Workspace').click();
  await page.getByLabel('Environment isolation').selectOption('per-environment');
  await node('Shop bundle').click();
  await page.getByLabel('Targets').fill('3');
  await node('Daily pipeline').click();
  await page.getByLabel(/^Running hours per day/).fill('1');
  await page.getByRole('button', { name: 'Submit design' }).click();
  await expect(page.getByTestId('story-result')).toContainText('Grade S');
});

test('Chapter 7: every cost gets an owner and level 31 can be won; the ending shows after level 35', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop');
  const seed = (count: number) => page.evaluate((n) => {
    const levels = Object.fromEntries(Array.from({ length: n }, (_, i) => [`L${String(i + 1).padStart(2, '0')}`, { best: { score: 100, grade: 'S' } }]));
    localStorage.setItem('as.story.save', JSON.stringify({ schemaVersion: 1, playerName: 'Ada', currentLevel: `L${n}`, levels, settings: { locale: 'en' }, savedAt: new Date(0).toISOString() }));
  }, count);
  await page.goto('/');
  await seed(30);
  await page.goto('/story');
  await expect(page.getByTestId('story-finished')).toHaveCount(0);
  await page.getByRole('link', { name: /^Play: A man called Compute/ }).click();
  await page.getByTestId('dialogue').getByRole('button', { name: 'Skip' }).click();

  const node = (name: string) => page.getByTestId('canvas-node').filter({ has: page.getByText(name, { exact: true }) });
  for (const [name, value] of [['Daily pipeline', 'usage-policy'], ['Send orders', 'usage-policy'], ['SQL Warehouse', 'tags']]) {
    await node(name).click();
    await page.getByLabel('Cost attributed with').selectOption(value);
  }
  await node('Cluster (2)').click();
  await page.keyboard.press('Delete');
  await expect(node('Cluster (2)')).toHaveCount(0);
  await page.getByRole('button', { name: 'Submit design' }).click();
  await expect(page.getByTestId('story-result')).toContainText('Grade S');

  await page.goto('/');
  await seed(35);
  await page.goto('/story');
  await expect(page.getByTestId('story-rank')).toHaveText('Principal Architect');
  await page.getByTestId('story-finished').getByRole('link', { name: 'Open Free Mode' }).click();
  await expect(page).toHaveURL(/\/studio/);
});

test('the level map fits a phone in Spanish, with the ending at the bottom @mobile', async ({ page }) => {
  await page.addInitScript(() => {
    const levels = Object.fromEntries(Array.from({ length: 35 }, (_, i) => [`L${String(i + 1).padStart(2, '0')}`, { best: { score: 100, grade: 'S' } }]));
    localStorage.setItem('as.lang', 'es');
    localStorage.setItem('as.story.save', JSON.stringify({ schemaVersion: 1, playerName: 'Ada', currentLevel: 'L35', levels, settings: { locale: 'es' }, savedAt: new Date(0).toISOString() }));
  });
  await page.goto('/story');
  await expect(page.getByRole('heading', { name: 'Modo Historia' })).toBeVisible();
  await expect(page.getByTestId('story-finished')).toContainText('Terminaste el Modo Historia');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});
