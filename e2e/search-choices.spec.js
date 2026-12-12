import { test, expect, start, add } from './shop.js';

test('ambiguous Power search shows both packs and requires an explicit keyboard choice', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await start(page);
  const query = page.locator('#query');
  const options = page.locator('#search-choices button');
  await query.fill('pwoer');
  await expect(options).toHaveCount(2);
  await expect(options.nth(0)).toContainText('Granola Power');
  await expect(options.nth(0)).toContainText('500 g');
  await expect(options.nth(1)).toContainText('Barra Power');
  await expect(options.nth(1)).toContainText('50 g');
  await expect(options.nth(1)).toContainText('1.450');
  await expect(page.locator('#suggest-query')).toBeHidden();
  await expect(page.locator('article')).toHaveCount(0);
  await expect(query).toHaveValue('pwoer');
  await expect(page.locator('#count')).toHaveText('0');
  await options.nth(1).press('Enter');
  await expect(query).toHaveValue('Barra Power 50 g');
  await expect(page.locator('article')).toHaveAttribute('data-product', 'BPO');
  await expect(page.locator('[data-detail=BPO]')).toBeFocused();
  await expect(page.locator('#count')).toHaveText('0');
  await page.goBack();
  await expect(query).toHaveValue('pwoer');
  await expect(options).toHaveCount(2);
  await options.first().click();
  await expect(page.locator('article')).toHaveAttribute('data-product', 'GPO');
  await add(page, 'GPO');
  await expect(page.locator('#count')).toHaveText('1');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test('choices keep a half kilo, hide unavailable weights and preserve a price limit', async ({ page }) => {
  await start(page, '/?peso=500+g&hasta=6000');
  const q = page.locator('#query');
  const options = page.locator('#search-choices button');
  await q.fill('granloas 500 g');
  await expect(options).toHaveCount(1);
  await expect(options.first()).toContainText('Granola Golden');
  await expect(options.first()).toContainText('500 g');
  await expect(page.locator('#suggest-query')).toBeHidden();
  await options.first().click();
  await expect(page.locator('article')).toHaveAttribute('data-product', 'G05');
  await expect(page.locator('#active-filters')).toContainText('500 g');
  await expect(page.locator('#active-filters')).toContainText('6.000');
  await page.goBack();
  await expect(q).toHaveValue('granloas 500 g');
  await expect(options).toHaveCount(1);
  await page.reload();
  await expect(q).toHaveValue('granloas 500 g');
  await expect(options).toHaveCount(1);
  for (const invalid of ['granoals 50 g', 'pwoer', 'G06', 'cranola golden 500 g 1 kg', 'granloas 750 g']) {
    await q.fill(invalid);
    await expect(page.locator('#empty-body')).toContainText(invalid);
    await expect(options).toHaveCount(0);
    await expect(page.locator('#suggest-query')).toBeHidden();
  }
  await expect(page.locator('#count')).toHaveText('0');
});

test('four almonds show stock before selection and the stock filter excludes sold out packs', async ({
  page,
}) => {
  await start(page);
  await page.locator('#query').fill('almndra');
  const options = page.locator('#search-choices button');
  await expect(options).toHaveCount(4);
  await expect(options.filter({ hasText: 'con daño' })).toContainText('Sin stock');
  await page.goto('/?q=almndra&stock=1&orden=price-asc');
  await expect(options).toHaveCount(3);
  await expect(options.filter({ hasText: 'con daño' })).toHaveCount(0);
  await expect(options.first()).toContainText('Guara');
  await options.first().click();
  await expect(page.locator('article')).toHaveAttribute('data-product', 'AGU');
  await expect(page.locator('#active-filters')).toContainText('Con stock');
  await expect(page.locator('#sort')).toHaveValue('price-asc');
});
