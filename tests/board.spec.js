import { test, expect } from '@playwright/test';

const stages = ['Backlog', 'Doing', 'Review', 'Done'];
const lane = (page, stage) => page.getByRole('region', { name: stage, exact: true });
const card = (page, title) => page.locator('.card').filter({ has: page.getByText(title, { exact: true }) });
const titles = (page, stage) => lane(page, stage).locator('.card-title');
const field = (page, name) => page.getByLabel(name, { exact: false });
const save = page => page.getByRole('button', { name: 'Salvar' }).click();
async function create(page, title, control = 'Novo cartão') {
  await page.getByRole('button', { name: control, exact: true }).click();
  await field(page, 'Título').fill(title);
  await save(page);
  await expect(card(page, title)).toBeVisible();
}
async function order(page) {
  return Promise.all(stages.map(stage => titles(page, stage).allTextContents()));
}
async function drag(page, title, stage, before) {
  const source = card(page, title);
  const target = before ? card(page, before) : lane(page, stage).locator('.column');
  const a = await source.boundingBox();
  const b = await target.boundingBox();
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, before ? b.y + 3 : b.y + b.height - 4, { steps: 12 });
  await page.mouse.up();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('R01–R04, R10: quadro inicial, criação, validação e reedição sem tags', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.column h2')).toHaveText(['Backlog0', 'Doing0', 'Review0', 'Done0']);
  await expect(page.locator('.card')).toHaveCount(0);
  await expect(page.locator('button')).toHaveText(['Novo cartão', 'Adicionar cartão', 'Cancelar', 'Salvar']);
  for (const stage of stages.slice(1)) await expect(lane(page, stage).getByRole('button')).toHaveCount(0);
  await lane(page, 'Backlog').getByRole('button', { name: 'Adicionar cartão' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('input,textarea,select')).toHaveCount(3);
  await expect(dialog.locator('label')).toHaveText(['Título', 'Descrição (opcional)', 'Prazo (opcional)']);
  await save(page);
  await expect(dialog).toBeVisible();
  await expect(page.locator('.card')).toHaveCount(0);
  await field(page, 'Título').fill('Tarefa A');
  await save(page);
  await create(page, 'Tarefa B');
  expect(await order(page)).toEqual([['Tarefa A', 'Tarefa B'], [], [], []]);
  await card(page, 'Tarefa A').click();
  await expect(field(page, 'Descrição')).toHaveValue('');
  await expect(field(page, 'Prazo')).toHaveValue('');
  await field(page, 'Título').fill('  ');
  await save(page);
  await expect(dialog).toBeVisible();
  await expect(titles(page, 'Backlog')).toHaveText(['Tarefa A', 'Tarefa B']);
  await field(page, 'Título').fill('Tarefa editada');
  await field(page, 'Descrição').fill('Verificar o quadro');
  await field(page, 'Prazo').fill('2027-12-08');
  await save(page);
  await expect(card(page, 'Tarefa editada')).toHaveText('Tarefa editada08 dez');
  await card(page, 'Tarefa editada').click();
  await expect(field(page, 'Título')).toHaveValue('Tarefa editada');
  await expect(field(page, 'Descrição')).toHaveValue('Verificar o quadro');
  await expect(field(page, 'Prazo')).toHaveValue('2027-12-08');
  await field(page, 'Descrição').fill('');
  await field(page, 'Prazo').fill('');
  await save(page);
  await expect(card(page, 'Tarefa editada')).toHaveText('Tarefa editada');
  await card(page, 'Tarefa editada').click();
  await expect(field(page, 'Descrição')).toHaveValue('');
  await expect(field(page, 'Prazo')).toHaveValue('');
});

test('R05–R08: arraste real, oito destinos recusados, retorno e ordem em cada coluna', async ({ page }) => {
  await page.goto('/');
  await create(page, 'A');
  await create(page, 'B');
  const forbidden = { Backlog: ['Review', 'Done'], Doing: ['Backlog', 'Done'], Review: ['Backlog'], Done: ['Backlog', 'Doing', 'Review'] };
  for (const [i, stage] of stages.entries()) {
    await expect(titles(page, stage)).toHaveText(['A', 'B']);
    await drag(page, 'B', stage, 'A');
    await expect(titles(page, stage)).toHaveText(['B', 'A']);
    for (const to of forbidden[stage]) {
      const previous = await order(page);
      await drag(page, 'A', to);
      expect(await order(page)).toEqual(previous);
      await expect(page.getByRole('status')).toContainText(to);
      await expect(page.getByRole('status')).toContainText(/não|antes/i);
      if (stage === 'Backlog' && to === 'Review') await expect(page.getByRole('status')).toHaveText('Mova o cartão para Doing antes de enviá-lo para Review.');
    }
    if (stage === 'Review') {
      await drag(page, 'A', 'Doing');
      await expect.poll(() => order(page)).toEqual([[], ['A'], ['B'], []]);
      await drag(page, 'A', 'Review');
      await expect.poll(() => order(page)).toEqual([[], [], ['B', 'A'], []]);
    }
    if (i < stages.length - 1) {
      for (const title of ['A', 'B']) {
        await drag(page, title, stages[i + 1]);
        await expect(card(page, title)).toHaveCount(1);
        await expect(lane(page, stages[i + 1]).getByText(title, { exact: true })).toBeVisible();
        await expect(lane(page, stage).getByText(title, { exact: true })).toHaveCount(0);
      }
    }
  }
});

for (const initial of [['A'], ['A', 'B']]) {
  test(`Alt+direita cancela o arraste pendente com ${initial.length} cartão(ões)`, async ({ page }) => {
    await page.goto('/');
    for (const title of initial) await create(page, title);
    const source = await card(page, 'A').boundingBox();
    const target = await lane(page, 'Doing').locator('.column').boundingBox();
    await page.mouse.move(source.x + 10, source.y + 10);
    await page.mouse.down();
    await page.mouse.move(target.x + 10, target.y + 10, { steps: 8 });
    await expect(page.locator('.drag-preview')).toBeVisible();
    await page.keyboard.press('Alt+ArrowRight');
    await expect(titles(page, 'Doing')).toHaveText(['A']);
    await expect(page.locator('.drag-preview')).toHaveCount(0);
    await page.mouse.up();
    const expected = [initial.slice(1), ['A'], [], []];
    expect(await order(page)).toEqual(expected);
    await page.reload();
    expect(await order(page)).toEqual(expected);
  });
}

test('R09: criações concorrentes em duas abas persistem uma vez cada', async ({ page, context }) => {
  const other = await context.newPage();
  const tabs = [page, other];
  for (const [i, tab] of tabs.entries()) {
    await tab.goto('/');
    await tab.getByRole('button', { name: 'Novo cartão' }).click();
    await field(tab, 'Título').fill(['A', 'B'][i]);
  }
  await Promise.all(tabs.map(save));
  for (const tab of tabs) {
    await expect(titles(tab, 'Backlog')).toHaveCount(2);
    expect((await titles(tab, 'Backlog').allTextContents()).sort()).toEqual(['A', 'B']);
  }
  const previous = await order(page);
  await other.reload();
  expect(await order(other)).toEqual(previous);
});

test('R09: edição obsoleta não substitui os campos salvos na outra aba', async ({ page, context }) => {
  await page.goto('/');
  await create(page, 'A');
  const other = await context.newPage();
  await other.goto('/');
  await card(other, 'A').click();
  await field(other, 'Título').fill('Rascunho');
  await card(page, 'A').click();
  await field(page, 'Descrição').fill('Salva na primeira aba');
  await save(page);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await save(other);
  await expect(other.getByRole('alert')).toContainText('Cancele e reabra');
  await expect(field(other, 'Título')).toHaveValue('Rascunho');
  await other.getByRole('button', { name: 'Cancelar' }).click();
  await card(other, 'A').click();
  await expect(field(other, 'Descrição')).toHaveValue('Salva na primeira aba');
});

test('R09: movimento com ID fora da origem é recusado antes de gravar', async ({ page, context }) => {
  await page.goto('/');
  await create(page, 'A');
  await create(page, 'B');
  const stale = await context.newPage();
  // Hold the stale view even after the other tab moves A.
  await stale.addInitScript(() => window.addEventListener('storage', e => e.stopImmediatePropagation()));
  await stale.goto('/');
  await card(page, 'A').press('Alt+ArrowRight');
  await expect(titles(page, 'Doing')).toHaveText(['A']);
  await stale.evaluate(() => {
    Storage.prototype.setItem = () => { throw new Error('Não deveria haver tentativa de gravação'); };
  });
  await card(stale, 'A').press('Alt+ArrowRight');
  await expect(stale.getByRole('status')).toContainText('A posição dos cartões mudou');
  expect(await order(stale)).toEqual([['B'], ['A'], [], []]);
  await page.reload();
  expect(await order(page)).toEqual([['B'], ['A'], [], []]);
});

test('R09: reabertura do mesmo perfil preserva os campos e a posição', async ({ playwright, baseURL }, testInfo) => {
  const open = () => playwright.chromium.launchPersistentContext(testInfo.outputPath('perfil'), { baseURL, viewport: { width: 1440, height: 900 } });
  let context = await open();
  try {
    let page = context.pages()[0];
    await page.goto('/');
    for (const title of ['A', 'B', 'C']) await create(page, title);
    await card(page, 'A').click();
    await field(page, 'Título').fill('Editada');
    await field(page, 'Descrição').fill('Texto\ncom duas linhas.');
    await field(page, 'Prazo').fill('2028-02-29');
    await save(page);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await drag(page, 'B', 'Doing');
    await expect(titles(page, 'Doing')).toHaveText(['B']);
    await drag(page, 'Editada', 'Doing');
    await expect(titles(page, 'Doing')).toHaveText(['B', 'Editada']);
    await drag(page, 'Editada', 'Doing', 'B');
    await expect(titles(page, 'Doing')).toHaveText(['Editada', 'B']);
    const previous = await order(page);
    expect(previous).toEqual([['C'], ['Editada', 'B'], [], []]);
    await context.close();
    context = await open();
    page = context.pages()[0];
    await page.goto('/');
    expect(await order(page)).toEqual(previous);
    await card(page, 'Editada').click();
    await expect(field(page, 'Título')).toHaveValue('Editada');
    await expect(field(page, 'Descrição')).toHaveValue('Texto\ncom duas linhas.');
    await expect(field(page, 'Prazo')).toHaveValue('2028-02-29');
  } finally {
    await context.close();
  }
});

test('Composição do Paper em 1440 × 900, sem recursos externos', async ({ page, baseURL }, testInfo) => {
  const requests = [];
  const errors = [];
  page.on('request', request => requests.push(request.url()));
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.locator('header').boundingBox()).toEqual({ x: 0, y: 0, width: 1440, height: 64 });
  for (const [i, stage] of stages.entries()) {
    const bounds = await lane(page, stage).locator('.column').boundingBox();
    expect(bounds).toEqual({ x: 40 + 344 * i, y: 128, width: 328, height: i === 0 ? 104 : 60 });
  }
  expect(await page.locator('h1 img').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  expect(requests.every(url => new URL(url).origin === baseURL)).toBe(true);
  expect(errors).toEqual([]);
  const path = testInfo.outputPath('primeiro-acesso.png');
  await page.screenshot({ path });
  await testInfo.attach('primeiro-acesso', { path, contentType: 'image/png' });
});

test.describe('Tela estreita', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('criar pela navegação com Done à vista revela o cartão no Backlog', async ({ page }, testInfo) => {
    await page.goto('/');
    await lane(page, 'Done').scrollIntoViewIfNeeded();
    await expect(lane(page, 'Backlog')).not.toBeInViewport();
    await create(page, 'Conferir');
    await expect(card(page, 'Conferir')).toBeFocused();
    await expect(card(page, 'Conferir')).toBeInViewport({ ratio: 1 });
    await expect(titles(page, 'Backlog')).toHaveText(['Conferir']);
    await testInfo.attach('retorno-ao-cartao', { body: await page.screenshot(), contentType: 'image/png' });
  });
  test('arraste por toque alcança a próxima coluna com rolagem na borda', async ({ page, context }) => {
    await page.goto('/');
    await create(page, 'Conferir');
    const source = await card(page, 'Conferir').boundingBox();
    const y = source.y + source.height / 2;
    const x = source.x + source.width / 2;
    const client = await context.newCDPSession(page);
    const touch = (type, x, y) => client.send('Input.dispatchTouchEvent', {
      type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
    });
    await touch('touchStart', x, y);
    await touch('touchMove', x + 15, y);
    await touch('touchMove', 382, y);
    await expect.poll(() => page.locator('#board').evaluate(board => board.scrollLeft)).toBeGreaterThan(150);
    const target = await lane(page, 'Doing').locator('.column').boundingBox();
    await touch('touchMove', target.x + 30, target.y + 30);
    await touch('touchEnd');
    await expect(titles(page, 'Doing')).toHaveText(['Conferir']);
    await expect(titles(page, 'Backlog')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
});
