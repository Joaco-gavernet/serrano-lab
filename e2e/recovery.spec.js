import { test, expect, start, add, chooseDelivery } from './shop.js';
test('two tabs share cart changes without overwriting each other', async ({ page, context }) => {
  const other = await context.newPage();
  await Promise.all([start(page), start(other)]);
  // Firefox shares one physical pointer between pages. Dispatch both native
  // button activations concurrently so the test exercises the cart lock.
  const controls = [page.locator('article [data-sku=PIS]'), other.locator('article [data-sku=ANP]')];
  for (const control of controls) {
    await expect(control).toBeVisible();
    await expect(control).toBeEnabled();
  }
  await Promise.all(controls.map((control) => control.evaluate((button) => button.click())));
  for (const tab of [page, other]) {
    await expect(tab.locator('#count')).toHaveText('2');
    await tab.locator('#basket').click();
    await expect(tab.locator('#submit')).toContainText('60.400');
  }
  await other.locator('#lines [data-sku=ANP][data-delta="-1"]').click();
  await expect(page.locator('#submit')).toContainText('38.900');
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation')).toContainText('38.900');
  await expect(other.locator('#count')).toHaveText('0');
  await expect(other.locator('#confirmation')).toContainText('38.900');
});
test('a lost confirmation survives reload and the last two packs are charged once', async ({
  page,
  request,
}) => {
  const keys = [];
  await page.route('**/api/orders', async (route) => {
    keys.push(route.request().headers()['idempotency-key']);
    if (keys.length !== 1) return route.continue();
    const response = await route.fetch();
    expect(response.ok()).toBeTruthy();
    await route.abort('failed');
  });
  await start(page);
  await add(page, 'ACA');
  await add(page, 'ACA');
  await page.locator('#basket').click();
  await page.locator('#submit').click();
  await expect(page.locator('#submit')).toContainText('Recuperar');
  await page.reload();
  await expect(page.locator('#submit')).toContainText('Recuperar');
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation')).toContainText('Pedido confirmado');
  await expect(page.locator('#confirmation')).toContainText('36.000');
  expect(keys.length).toBe(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[1]).toBe(keys[0]);
  const catalog = await (await request.get('/api/products')).json();
  expect(catalog.find((p) => p.sku === 'ACA').stock).toBe(0);
});
test('a stale response cannot remove a later shipping fee', async ({ page }) => {
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  let seen;
  const waiting = new Promise((resolve) => {
    seen = resolve;
  });
  await page.route('**/api/quote', async (route) => {
    if (route.request().postDataJSON().delivery === 'pickup') {
      seen();
      await hold;
    }
    await route.continue();
  });
  await start(page);
  await add(page, 'CAJ');
  await page.locator('#basket').click();
  await waiting;
  await chooseDelivery(page);
  await expect(page.locator('#submit')).toContainText('21.700');
  const done = page.waitForResponse((r) => r.url().endsWith('/api/quote'));
  release();
  await done;
  await expect(page.locator('#submit')).toContainText('21.700');
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation')).toContainText('21.700');
});
test('a second buyer takes the last units between a quote and confirmation', async ({ page, request }) => {
  await start(page);
  await add(page, 'ACA');
  await page.locator('#basket').click();
  await expect(page.locator('#submit')).toContainText('18.000');
  const result = await request.post('/api/orders', {
    data: { items: [{ sku: 'ACA', quantity: 2 }], delivery: 'pickup', expectedTotal: 36000 },
    headers: { 'idempotency-key': 'last-two' },
  });
  expect(result.ok()).toBeTruthy();
  await page.locator('#submit').click();
  await expect(page.locator('#cart-empty')).toBeVisible();
  await expect(page.locator('#cart')).toContainText(/stock/);
  await expect(page.locator('#count')).toHaveText('0');
});
test('an offline catalog can be retried, and a failed quote does not place an order', async ({ page }) => {
  await page.route('**/api/products', (r) => r.abort(), { times: 1 });
  await page.goto('/');
  await page.locator('#retry-load').click();
  await add(page, 'PIS');
  await page.route('**/api/quote', (r) => r.abort(), { times: 1 });
  await page.locator('#basket').click();
  await expect(page.locator('#submit')).toBeDisabled();
  await page.locator('#error button').click();
  await expect(page.locator('#submit')).toContainText('38.900');
});
