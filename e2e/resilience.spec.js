import { test, expect, start, add } from './shop.js';
import AxeBuilder from '@axe-core/playwright';

test('the mobile sort stays operable and keeps native text inside its control', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await start(page);
  await page.locator('#sort').focus();
  await expect(page.locator('#sort')).toBeFocused();
  await page.locator('#sort').selectOption('per-kg');
  await expect(page.locator('#active-filters')).toContainText('Menor precio por kg');
  await expect(page.locator('article').first()).toHaveAttribute('data-product', 'PRU');
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
  await page.locator('[data-clear=sort]').click();
  await expect(page.locator('#sort')).toHaveValue('default');
  await expect(page.locator('article').first()).toHaveAttribute('data-product', 'PIS');
});
test('the buy control is fully visible on a short phone in either Golden size', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await start(page, '/?producto=G05');
  for (const sku of ['G05', 'G10']) {
    await page.locator('#profile [data-detail=' + sku + ']').click();
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {})));
    });
    await expect(page.locator('#detail-buy')).toBeInViewport({ ratio: 1 });
    const box = await page.locator('#detail-buy').boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual(568);
  }
});
test('a read-only browser can finish a purchase with a visible storage warning', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('No space left', 'QuotaExceededError');
    };
  });
  await start(page);
  await add(page, 'ANP');
  await page.locator('#basket').click();
  await expect(page.locator('#session-warning')).toContainText('pestaña');
  await expect(page.locator('#submit')).toContainText('21.500');
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation h3')).toHaveText('Pedido confirmado');
  await expect(page.locator('#count')).toHaveText('0');
});
test('a broken pending record cannot start a recovery or block an intact cart', async ({ page }) => {
  await start(page);
  await page.evaluate(() => {
    localStorage.setItem(
      'serrano.purchase',
      JSON.stringify({
        cart: { ANP: 1 },
        pending: {
          key: '',
          body: {
            items: [{ sku: 'ANP', quantity: 1 }],
            expectedTotal: 21500,
            delivery: 'pickup',
            payment: 'approved',
          },
        },
      }),
    );
  });
  await page.reload();
  await expect(page.locator('#count')).toHaveText('1');
  await expect(page.locator('#cart')).toBeHidden();
  await page.locator('#basket').click();
  await expect(page.locator('#submit')).toContainText('21.500');
});
test('two rapid submissions and another tab create only one order', async ({ page, context, request }) => {
  const other = await context.newPage();
  await Promise.all([start(page), start(other)]);
  await add(page, 'ACA');
  for (const tab of [page, other]) {
    await expect(tab.locator('#count')).toHaveText('1');
    await tab.locator('#basket').click();
    await expect(tab.locator('#submit')).toContainText('18.000');
  }
  const requests = [];
  context.on('request', (r) => {
    if (r.url().endsWith('/api/orders')) requests.push(r.method());
  });
  await Promise.all(
    [page, other].map((tab) =>
      tab.locator('#checkout').evaluate((form) => {
        form.requestSubmit();
        form.requestSubmit();
      }),
    ),
  );
  for (const tab of [page, other]) {
    await expect(tab.locator('.receipt-totals')).toContainText('18.000');
    await expect(tab.locator('#count')).toHaveText('0');
    await expect(tab.locator('#error')).toBeEmpty();
  }
  const stock = await (await request.get('/api/products')).json();
  expect(stock.find((p) => p.sku === 'ACA').stock).toBe(1);
  expect(requests).toEqual(['POST']);
  await other.close();
});
test('the spelling suggestion, optional pack and itemized receipt are accessible with reduced motion', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  async function scan(name) {
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect
      .soft(
        results.violations.map((v) => [v.id, v.nodes.slice(0, 2).map((n) => n.target)]),
        name,
      )
      .toEqual([]);
  }
  await page.locator('#query').fill('pistahco');
  await scan('search');
  await page.locator('#clear-search').click();
  await add(page, 'G05');
  await page.locator('#basket').click();
  await expect(page.locator('#suggest-pack')).toBeVisible();
  await scan('pack');
  await page.locator('#suggest-pack button').click();
  await page.locator('#submit').click();
  await expect(page.locator('.receipt-totals')).toBeVisible();
  await scan('receipt');
});
