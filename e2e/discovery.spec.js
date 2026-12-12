import { test, expect, start } from './shop.js';

test('one typo offers an explicit correction and Back restores the exact query', async ({ page }) => {
  await start(page);
  await page.locator('#query').fill('pistahco');
  await expect(page.locator('article')).toHaveCount(0);
  await expect(page.locator('#suggest-query')).toContainText('Pistacho natural pelado');
  await expect(page.locator('#query')).toHaveValue('pistahco');
  await page.locator('#suggest-query').press('Enter');
  await expect(page.locator('article')).toHaveCount(1);
  await expect(page.locator('[data-detail=PIS]')).toBeFocused();
  await page.goBack();
  await expect(page.locator('#query')).toHaveValue('pistahco');
  await expect(page.locator('#suggest-query')).toBeVisible();
  await page.locator('#query').fill('almndra');
  await expect(page.locator('#suggest-query')).toBeHidden();
  await page.locator('#query').fill('P19');
  await expect(page.locator('#suggest-query')).toBeHidden();
});
test('a hidden exact match can reopen without losing the query', async ({ page }) => {
  await start(page, '/?peso=500+g');
  await page.locator('#query').fill('PIS');
  await expect(page.locator('#empty')).toBeVisible();
  await expect(page.locator('#suggest-query')).toContainText('sin filtros');
  await page.locator('#suggest-query').click();
  await expect(page.locator('#query')).toHaveValue('PIS');
  await expect(page.locator('article')).toHaveCount(1);
  await expect(page.locator('#active-filters')).toBeEmpty();
  await page.goBack();
  await expect(page.locator('#active-filters')).toContainText('500 g');
  await page.locator('#query').fill('pistahco');
  await expect(page.locator('#suggest-query')).toBeHidden();
});
test('Golden shows the actual saving per kilo and keeps the selected pack', async ({ page }) => {
  await start(page, '/?producto=G05');
  await expect(page.locator('#pack-saving')).toContainText('600');
  await expect(page.locator('#detail-buy')).toContainText('5.300');
  await page.locator('#profile [data-detail=G10]').click();
  await expect(page.locator('#pack-saving')).toContainText('2 de 500 g');
  await expect(page.locator('#detail-buy')).toContainText('10.000');
  await page.locator('#detail-buy').click();
  await page.locator('#basket').click();
  await expect(page.locator('#lines')).toContainText('1 kg');
  await expect(page.locator('#submit')).toContainText('10.000');
});
test('Spanish fractions and decimal weights find the exact pack and survive a reload', async ({ page }) => {
  await start(page);
  const input = page.locator('#query');
  for (const [text, sku] of [
    ['granola golden 0,5 kg', 'G05'],
    ['golden ½ kg', 'G05'],
    ['barra x50g', 'BPO'],
    ['Golden 1000 gramos', 'G10'],
  ]) {
    await input.fill(text);
    await expect(page.locator('article')).toHaveCount(1);
    await expect(page.locator('article')).toHaveAttribute('data-product', sku);
  }
  await page.reload();
  await expect(input).toHaveValue('Golden 1000 gramos');
  await expect(page.locator('article')).toHaveAttribute('data-product', 'G10');
  await input.fill('G10 500g');
  await expect(page.locator('#empty')).toBeVisible();
  await expect(page.locator('#suggest-query')).toBeHidden();
  await input.fill('Golden x 1/2 kilo');
  await page.locator('[data-detail=G05]').click();
  await expect(page.locator('#detail-buy')).toContainText('5.300');
  await page.locator('#more').click();
  await page.locator('#detail-buy').click();
  await page.locator('#basket').click();
  await expect(page.locator('#submit')).toContainText('10.600');
});
