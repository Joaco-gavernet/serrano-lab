import { test, expect, start, add, chooseDelivery, openQuick } from './shop.js';
import AxeBuilder from '@axe-core/playwright';

test('a shared wholesale list contains only codes and quantities and waits for buyer consent', async ({
  page,
  browser,
  baseURL,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value) => {
          window.copied = value;
        },
      },
    }),
  );
  await start(page, '/?q=pistacho');
  await add(page, 'PIS');
  await page.locator('#basket').click();
  await chooseDelivery(page, '0123');
  await page.locator('#offer summary').click();
  await page.locator('#coupon').fill('MAYOR10');
  await page.locator('#apply-coupon').click();
  await expect(page.locator('#submit')).toContainText('38.510');
  await page.locator('#share-list').click();
  const url = await page.locator('#list-url').inputValue();
  expect(url).toBe(baseURL + '/#lista=PIS:1');
  await page.locator('#copy-list').click();
  await expect(page.locator('#copy-status')).toContainText('copiado');
  expect(await page.evaluate(() => window.copied)).toBe(url);
  expect(await page.locator('#share').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  const buyer = await browser.newPage();
  try {
    await buyer.goto(url);
    await expect(buyer.locator('#quick-title')).toHaveText('Lista compartida');
    await expect(buyer.locator('#preview')).toContainText('38.900');
    await expect(buyer.locator('#count')).toHaveText('0');
    await expect(buyer).toHaveURL(baseURL + '/');
    await buyer.locator('#add-list').click();
    await expect(buyer.locator('#submit')).toContainText('38.900');
    await expect(buyer.locator('#postal')).toHaveValue('');
    await expect(buyer.locator('#coupon')).toHaveValue('');
    await buyer.reload();
    await expect(buyer.locator('#count')).toHaveText('1');
    await expect(buyer.locator('#quick')).toBeHidden();
  } finally {
    await buyer.close();
  }
});
test('a receipt link can be selected when clipboard access is denied', async ({ page, baseURL }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          throw Error('blocked');
        },
      },
    }),
  );
  await start(page);
  await openQuick(page);
  await page.locator('#example').click();
  await page.locator('#add-list').click();
  await expect(page.locator('#submit')).toContainText('61.200');
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation')).toContainText('Pedido confirmado');
  await page.locator('#share-list').press('Enter');
  await expect(page.locator('#list-url')).toHaveValue(baseURL + '/#lista=ANP:2,CAJ:1');
  await page.locator('#copy-list').click();
  await expect(page.locator('#copy-status')).toContainText('Copiá');
  await expect(page.locator('#list-url')).toBeFocused();
  expect(
    await page.locator('#list-url').evaluate((i) => i.selectionEnd - i.selectionStart === i.value.length),
  ).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.locator('#confirmation')).toContainText('61.200');
});
test('unavailable packs in a shared list cannot partially change an existing cart', async ({ page }) => {
  await start(page);
  await add(page, 'PIS');
  await page.goto('/#lista=CAJ:1,ACA:3');
  await expect(page.locator('#paste-error')).toContainText('stock');
  await expect(page.locator('#preview')).toBeEmpty();
  await page.locator('#add-list').click();
  await expect(page.locator('#count')).toHaveText('1');
  await page.locator('#paste').fill('CAJ 1');
  await page.locator('#add-list').click();
  await expect(page.locator('#submit')).toContainText('57.100');
});
test('invalid and duplicate links cannot overwrite an unsaved quick order', async ({ page }) => {
  await start(page);
  await openQuick(page);
  await page.locator('#paste').fill('BPO 7');
  await page.keyboard.press('Escape');
  await page.goto('/#lista=CAJ:1,CAJ:2');
  await expect(page.locator('#paste-error')).toContainText('enlace');
  await expect(page.locator('#paste')).toHaveValue('BPO 7');
  await expect(page.locator('#count')).toHaveText('0');
  await page.keyboard.press('Escape');
  await page.goto('/#lista=G05:2');
  await expect(page.locator('#paste')).toHaveValue('BPO 7');
  await expect(page.locator('#paste-error')).toContainText('borrador');
  await page.locator('#add-list').click();
  await expect(page.locator('#submit')).toContainText('10.150');
});

test('a missing receipt takes priority over an incoming list and keeps the retry key', async ({
  page,
  baseURL,
}) => {
  const keys = [];
  await page.route('**/api/orders', async (route) => {
    keys.push(route.request().headers()['idempotency-key']);
    if (keys.length === 1) {
      const saved = await route.fetch();
      expect(saved.ok()).toBeTruthy();
      return route.abort('failed');
    }
    return route.continue();
  });
  await start(page);
  await add(page, 'CAJ');
  await page.locator('#basket').click();
  await expect(page.locator('#submit')).toContainText('18.200');
  await page.locator('#submit').click();
  await expect(page.locator('#submit')).toContainText('Recuperar');
  await page.goto('/#lista=PIS:1');
  await expect(page.locator('#quick')).toBeHidden();
  await expect(page.locator('#order-note')).toContainText('Recuperá');
  await expect(page.locator('#share-list')).toBeHidden();
  await expect(page.locator('#submit')).toContainText('Recuperar');
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation h3')).toHaveText('Pedido confirmado');
  await expect(page.locator('#confirmation .receipt-totals')).toContainText('18.200');
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBeTruthy();
  expect(keys[0]).toBe(keys[1]);
  const catalog = await (await page.request.get('/api/products')).json();
  expect(catalog.find((p) => p.sku === 'CAJ').stock).toBe(30);
  await expect(page.locator('#count')).toHaveText('0');
  await page.locator('#close').click();
  await page.goto(baseURL + '/#lista=PIS:1');
  await expect(page.locator('#preview')).toContainText('38.900');
  await expect(page.locator('#count')).toHaveText('0');
});
test('a valid shared list survives the initial catalog outage without auto-adding on retry', async ({
  page,
}) => {
  await page.route('**/api/products', (route) => route.abort('failed'), { times: 1 });
  await page.goto('/#lista=G05:2');
  await expect(page.locator('#retry-load')).toBeVisible();
  await expect(page.locator('#quick')).toBeHidden();
  await page.locator('#retry-load').click();
  await expect(page.locator('#preview')).toContainText('10.600');
  await expect(page.locator('#count')).toHaveText('0');
  await page.locator('#add-list').click();
  await expect(page.locator('#count')).toHaveText('2');
  await expect(page.locator('#submit')).toContainText('10.600');
});
