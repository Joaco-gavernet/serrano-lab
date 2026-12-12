import { test, expect, add, start } from './shop.js';

// The first catalog and quote use yesterday's price. The isolated order API
// already has today's price. Let it do real validation and stock accounting.
test('a higher price needs a fresh confirmation before stock changes', async ({ page, request }) => {
  const attempts = [];
  page.on('request', (r) => {
    if (r.url().endsWith('/api/orders')) attempts.push(r.postDataJSON().expectedTotal);
  });
  await page.route(
    '**/api/products',
    async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      data.find((p) => p.sku === 'CAJ').price = 18000;
      await route.fulfill({ response, json: data });
    },
    { times: 1 },
  );
  await page.route(
    '**/api/quote',
    async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      data.items[0].unitPrice = data.subtotal = data.total = 18000;
      await route.fulfill({ response, json: data });
    },
    { times: 1 },
  );
  const stock = async () =>
    (await (await request.get('/api/products')).json()).find((p) => p.sku === 'CAJ').stock;
  const initial = await stock();
  await start(page);
  await add(page, 'CAJ');
  await page.locator('#basket').click();
  await expect(page.locator('#submit')).toContainText('18.000');
  await page.locator('#submit').click();
  await expect(page.locator('#error')).toContainText('precio cambió');
  await expect(page.locator('#lines')).toContainText('18.200');
  await expect(page.locator('#submit')).toContainText('18.200');
  expect(attempts).toEqual([18000]);
  expect(await stock()).toBe(initial);
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation')).toContainText('Pedido confirmado');
  expect(attempts).toEqual([18000, 18200]);
  expect(await stock()).toBe(initial - 1);
});
test('a changed price at the quote step updates the product and total together', async ({ page }) => {
  await page.route(
    '**/api/products',
    async (route) => {
      const response = await route.fetch();
      const data = await response.json();
      data.find((p) => p.sku === 'PIS').price = 39900;
      await route.fulfill({ response, json: data });
    },
    { times: 1 },
  );
  await start(page);
  await add(page, 'PIS');
  await page.locator('#basket').click();
  await expect(page.locator('#submit')).toContainText('38.900');
  await expect(page.locator('#lines')).toContainText('38.900');
  await expect(page.locator('#order-note')).toContainText('precio');
  await expect(page.locator('#progress')).toContainText('11.100');
  await page.locator('#close').click();
  await expect(page.locator('[data-product=PIS]')).toContainText('38.900');
  await expect(page.locator('#count')).toHaveText('1');
});
