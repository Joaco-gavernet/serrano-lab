import { test, expect, start, add, openQuick, chooseDelivery } from './shop.js';
import { readFile } from 'node:fs/promises';
async function savedOrder(page) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#save-list').click()]);
  return {
    name: download.suggestedFilename(),
    mimeType: 'text/csv',
    buffer: await readFile(await download.path()),
  };
}
test('a discounted delivery has a complete receipt and a reusable two-column order', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await start(page);
  await openQuick(page);
  await page.locator('#example').click();
  await page.locator('#add-list').click();
  await chooseDelivery(page, '0123');
  await page.locator('#offer summary').click();
  await page.locator('#coupon').fill('MAYOR10');
  await page.locator('#apply-coupon').click();
  await expect(page.locator('#submit')).toContainText('55.080');
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation h3')).toHaveText('Pedido confirmado');
  await expect(page.locator('.receipt-items')).toContainText('43.000');
  await expect(page.locator('.receipt-items')).toContainText('21.500');
  await expect(page.locator('.receipt-totals')).toContainText('6.120');
  await expect(page.locator('.receipt-totals')).toContainText('Envío');
  await expect(page.locator('.receipt-totals')).toContainText('Gratis');
  await expect(page.locator('.receipt-totals')).toContainText('55.080');
  await expect(page.locator('.receipt')).not.toContainText('0123');
  expect(await page.locator('#cart').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  const file = await savedOrder(page);
  expect(file.buffer.toString().trim()).toBe('ANP;2\r\nCAJ;1');
  await page.reload();
  await page.locator('#basket').click();
  await expect(page.locator('#confirmation')).toContainText('Tu último pedido');
  await expect(page.locator('.receipt-totals')).toContainText('Envío');
  await page.locator('#close').click();
  await openQuick(page);
  await page.locator('#list-file').setInputFiles(file);
  await expect(page.locator('#preview')).toContainText('61.200');
  await expect(page.locator('#count')).toHaveText('0');
  await page.locator('#add-list').click();
  await expect(page.locator('#count')).toHaveText('3');
  await expect(page.locator('#submit')).toContainText('61.200');
});
test('a draft export excludes checkout details and a file adds to the editable list', async ({ page }) => {
  await start(page);
  await add(page, 'PIS');
  await page.locator('#basket').click();
  await chooseDelivery(page, '0123');
  await expect(page.locator('#submit')).toContainText('42.400');
  const file = await savedOrder(page);
  expect(file.buffer.toString().trim()).toBe('PIS;1');
  await page.locator('#close').click();
  await openQuick(page);
  await page.locator('#paste').fill('CAJ 1');
  await page.locator('#list-file').setInputFiles(file);
  await expect(page.locator('#preview')).toContainText('57.100');
  await expect(page.locator('#count')).toHaveText('1');
  await page.locator('#add-list').click();
  await expect(page.locator('#submit')).toContainText('96.000');
});
test('oversized and unusable imports do not change the cart', async ({ page }) => {
  await start(page);
  await openQuick(page);
  const file = (name, data) =>
    page.locator('#list-file').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(data) });
  await file('large.csv', 'ANP 1\n'.repeat(3000));
  await expect(page.locator('#paste-error')).toContainText('grande');
  await expect(page.locator('#paste')).toHaveValue('');
  await file('wrong.xlsx', 'ANP 2');
  await expect(page.locator('#paste-error')).toContainText('CSV');
  await file('empty.txt', '  ');
  await expect(page.locator('#paste-error')).toContainText('vacío');
  await file('test.tsv', 'ANP\t2\nZZZ\t3');
  await expect(page.locator('#paste-error')).toContainText('Línea 2');
  await page.locator('#add-list').click();
  await expect(page.locator('#count')).toHaveText('0');
  await expect(page.locator('#preview')).toBeEmpty();
});
test('stock limits on a repeat order are visible before adding the available lines', async ({ page }) => {
  await start(page);
  await openQuick(page);
  await page.locator('#paste').fill('ACA 2\nG10 1');
  await page.locator('#add-list').click();
  await expect(page.locator('#submit')).toContainText('46.000');
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation h3')).toHaveText('Pedido confirmado');
  await expect(page.locator('.receipt-items')).toContainText('Sin stock');
  await expect(page.locator('#again')).toContainText('solo lo disponible');
  await expect(page.locator('#count')).toHaveText('0');
  await page.locator('#again').click();
  await expect(page.locator('#lines')).toContainText('Granola Golden');
  await expect(page.locator('#lines')).not.toContainText('Carmel');
  await expect(page.locator('#submit')).toContainText('10.000');
});
test('a damaged receipt is ignored while valid cart lines survive', async ({ page }) => {
  await start(page);
  await page.evaluate(() =>
    localStorage.setItem(
      'serrano.purchase',
      JSON.stringify({
        cart: { ANP: 1, ZZZ: 40 },
        last: {
          id: '10000000-0000-4000-8000-000000000001',
          delivery: 'ship',
          items: [{ sku: 'PIS', quantity: 1, unitPrice: 38900 }],
          subtotal: 38900,
          discount: 0,
          shipping: 3500,
          total: 1,
        },
      }),
    ),
  );
  await page.reload();
  await expect(page.locator('#count')).toHaveText('1');
  await page.locator('#basket').click();
  await page.locator('[data-remove=ANP]').click();
  await expect(page.locator('#cart-empty')).toBeVisible();
  await expect(page.locator('#confirmation')).toBeEmpty();
});
test('a saved receipt keeps its old unit prices while a repeat order gets a fresh quote', async ({
  page,
}) => {
  await start(page);
  // One real receipt for the original purchase.
  await add(page, 'ANP');
  await page.locator('#basket').click();
  await page.locator('#submit').click();
  await expect(page.locator('.receipt-totals')).toContainText('21.500');
  // The new storefront and its quote service both lower the price.
  await page.route('**/api/products', async (route) => {
    const response = await route.fetch();
    const rows = await response.json();
    rows.find((p) => p.sku === 'ANP').price = 20000;
    await route.fulfill({ response, json: rows });
  });
  await page.route('**/api/quote', async (route) => {
    const response = await route.fetch();
    const quote = await response.json();
    quote.items[0].unitPrice = quote.subtotal = quote.total = 20000;
    await route.fulfill({ response, json: quote });
  });
  await page.reload();
  await expect(page.locator('[data-product=ANP]')).toContainText('20.000');
  await page.locator('#basket').click();
  await expect(page.locator('.receipt-items')).toContainText('21.500');
  await expect(page.locator('.receipt-totals')).toContainText('21.500');
  await page.locator('#again').click();
  await expect(page.locator('#submit')).toContainText('20.000');
  await expect(page.locator('#lines')).toContainText('20.000');
});
