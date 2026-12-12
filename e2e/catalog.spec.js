import { test, expect, start, add, openQuick } from './shop.js';
import { readFile } from 'node:fs/promises';
import { products } from '../lib/products.js';

test('all product photos load with intentional labels and valid detail links', async ({ page }) => {
  await start(page);
  await expect(page.locator('article')).toHaveCount(products.length);
  const result = await page.locator('article').evaluateAll(async (cards) =>
    Promise.all(
      cards.map(async (c) => {
        const img = c.querySelector('img');
        img.loading = 'eager';
        await img.decode();
        return [
          c.querySelector('h3').textContent,
          img.naturalWidth,
          c.querySelector('a').getAttribute('href'),
        ];
      }),
    ),
  );
  expect(result).toEqual(products.map((p) => [p.name, 626, '/?producto=' + p.sku]));
  const ids = await page.locator('[id]').evaluateAll((els) => els.map((el) => el.id));
  expect(new Set(ids).size).toBe(ids.length);
});
test('switches package without losing the filtered view or its share link', async ({ page }) => {
  await start(page);
  await page.locator('#query').fill('golden');
  await expect(page.locator('article')).toHaveCount(2);
  await page.locator('[data-detail=G05]').click();
  await expect(page.locator('#profile')).toContainText('10.600/kg');
  await page.locator('#profile [data-detail=G10]').click();
  await expect(page.locator('#detail-buy')).toContainText('10.000');
  await expect(page).toHaveURL(/producto=G10/);
  await page.goBack();
  await expect(page.locator('#detail')).toBeHidden();
  await expect(page.locator('article')).toHaveCount(2);
  await expect(page.locator('#query')).toHaveValue('golden');
  await page.goForward();
  await expect(page.locator('#detail')).toBeVisible();
  await page.reload();
  await expect(page.locator('#detail-title')).toHaveText('Granola Golden');
  await page.locator('#amount').fill('3');
  await expect(page.locator('#detail-buy')).toContainText('30.000');
  await page.locator('#detail-buy').click();
  await expect(page.locator('#count')).toHaveText('3');
  await expect(page.locator('#detail')).not.toBeVisible();
});
test('keeps favorite products on this device and updates a second tab', async ({ page, context }) => {
  const other = await context.newPage();
  await Promise.all([start(page), start(other)]);
  await page.locator('[data-favorite=NXL]').click();
  await expect(other.locator('#favorite-count')).toHaveText('1');
  await other.locator('#favorites').click();
  await expect(other.locator('article')).toHaveCount(1);
  await other.reload();
  await expect(other.locator('article h3')).toHaveText('Nuez Chandler Mariposa XL');
  await other.locator('[data-favorite=NXL]').click();
  await expect(other.locator('#empty')).toBeVisible();
  await expect(page.locator('#favorite-count')).toBeHidden();
  await other.locator('#reset').click();
  await expect(other.locator('article')).toHaveCount(24);
});
test('filter draft can be cancelled, validated, applied, shared and cleared', async ({ page }) => {
  await start(page);
  await page.locator('#filter').click();
  await page.locator('#filters [name=min]').fill('18000');
  await page.locator('#filters [name=max]').fill('17000');
  await page.locator('#apply-filters').click();
  await expect(page.locator('#filter-error')).toContainText('máximo');
  await page.keyboard.press('Escape');
  await expect(page.locator('article')).toHaveCount(24);
  await page.locator('#filter').click();
  await expect(page.locator('#filters [name=min]')).toHaveValue('');
  await page.locator('#sizes label').filter({ hasText: '500 g' }).click();
  await page.locator('#available').check();
  await page.locator('#filters [name=max]').fill('6.000');
  await expect(page.locator('#apply-filters')).toContainText('1 producto');
  await page.locator('#apply-filters').click();
  await expect(page.locator('article h3')).toHaveText('Granola Golden');
  await page.reload();
  await expect(page.locator('article h3')).toHaveText('Granola Golden');
  await page.locator('[data-clear=max]').click();
  await expect(page.locator('article')).toHaveCount(2);
  await page.locator('#filter').click();
  await page.locator('#filters [type=reset]').click();
  await page.locator('#apply-filters').click();
  await expect(page.locator('article')).toHaveCount(24);
});
test('sorts both Golden sizes by kg and protects against failed searches', async ({ page }) => {
  await start(page);
  await page.locator('#query').fill('Golden');
  await page.locator('#sort').selectOption('per-kg');
  await expect(page.locator('article').first()).toHaveAttribute('data-product', 'G10');
  await page.locator('#query').fill('Café molido');
  await expect(page.locator('#empty')).toBeVisible();
  await page.locator('#reset').click();
  await expect(page.locator('article')).toHaveCount(24);
  await page.locator('#query').fill('castaña de caju');
  await expect(page.locator('article')).toHaveCount(1);
  await page.locator('#clear-search').click();
  await page.locator('#query').fill('NXL');
  await expect(page.locator('article')).toHaveCount(1);
  await page.locator('[data-detail=NXL]').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('#detail')).toBeHidden();
  await expect(page.locator('[data-detail=NXL]')).toBeFocused();
});
test('an unavailable lot offers available alternatives', async ({ page }) => {
  await start(page, '/?q=ADA');
  await expect(page.locator('.add')).toBeDisabled();
  await page.locator('[data-detail=ADA]').click();
  await page.locator('#alternatives').click();
  await expect(page.locator('#grid')).not.toContainText('Almendra con daño');
  await expect(page.locator('#grid')).toContainText('Almendra Non Pareil');
  await expect(page.locator('[data-category="Frutos secos"]')).toHaveAttribute('aria-current', 'true');
});
test('downloads only product data and fills a valid example order', async ({ page }) => {
  await start(page);
  await openQuick(page);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('#download').click()]);
  const csv = await readFile(await download.path(), 'utf8');
  expect(csv.split('\r\n')).toHaveLength(products.length + 1);
  expect(csv).toContain('ANP;Almendra Non Pareil;Granel · 1 kg;21500;52');
  await page.locator('#example').click();
  await expect(page.locator('#preview')).toContainText('61.200');
  await page.locator('#add-list').click();
  await expect(page.locator('#count')).toHaveText('3');
});
test('stock limit on detail stays enforced when part of a lot is already in cart', async ({ page }) => {
  await start(page);
  await add(page, 'ACA');
  await page.locator('[data-detail=ACA]').click();
  await expect(page.locator('#more')).toBeDisabled();
  await page.locator('#amount').fill('2');
  await page.locator('#detail-buy').click();
  await expect(page.locator('#detail')).toBeVisible();
  await page.locator('#amount').fill('1');
  await page.locator('#detail-buy').click();
  await expect(page.locator('#count')).toHaveText('2');
  await expect(page.locator('[data-sku=ACA][data-delta="1"]')).toBeDisabled();
});
