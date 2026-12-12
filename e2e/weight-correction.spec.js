import { test, expect, start, add } from './shop.js';

test('a suggested spelling keeps the half kilo on a phone and preserves the original search', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await start(page);
  const q = page.locator('#query');
  const choice = page.locator('#suggest-query');
  await q.fill('cranola golden ½ kg');
  await expect(page.locator('article')).toHaveCount(0);
  await expect(choice).toHaveText('¿Buscabas Granola Golden 500 g?');
  await expect(q).toHaveValue('cranola golden ½ kg');
  await choice.press('Enter');
  await expect(page.locator('article')).toHaveCount(1);
  await expect(page.locator('[data-detail=G05]')).toBeFocused();
  await expect(q).toHaveValue('Granola Golden 500 g');
  await page.goBack();
  await expect(q).toHaveValue('cranola golden ½ kg');
  await expect(choice).toBeVisible();
  await choice.click();
  await page.reload();
  await expect(page.locator('article')).toHaveAttribute('data-product', 'G05');
  await add(page, 'G05');
  await add(page, 'G05');
  await page.locator('#basket').click();
  await expect(page.locator('#lines')).toContainText('500 g');
  await expect(page.locator('#submit')).toContainText('10.600');
});

test('a spelling correction never changes the size, clears a filter or guesses a product code', async ({
  page,
}) => {
  await start(page, '/?peso=500+g');
  const q = page.locator('#query');
  const choice = page.locator('#suggest-query');
  await q.fill('goldeNn 500 g');
  await expect(choice).toHaveText('¿Buscabas Granola Golden 500 g?');
  for (const invalid of [
    'goldenn 1 kg',
    'goldenn 50 g',
    'goldenn 1 kg 500g',
    'barrra 500g',
    'G06 500 g',
    'cranola 500 g',
  ]) {
    await q.fill(invalid);
    await expect(page.locator('#empty-body')).toContainText(invalid);
    await expect(choice).toBeHidden();
    await expect(page.locator('#active-filters')).toContainText('500 g');
    await expect(page.locator('article')).toHaveCount(0);
  }
  await q.fill('grnaola golden 0,5 kg');
  await expect(choice).toHaveText('¿Buscabas Granola Golden 500 g?');
  await choice.click();
  await expect(page.locator('#active-filters')).toContainText('500 g');
  await expect(page.locator('article')).toHaveAttribute('data-product', 'G05');
});

test('an adjacent typo can recover an exact 50 g bar and never a 500 g pack', async ({ page }) => {
  await start(page);
  const q = page.locator('#query');
  const choice = page.locator('#suggest-query');
  await q.fill('barrra 500g');
  await expect(page.locator('#empty-body')).toContainText('barrra 500g');
  await expect(choice).toBeHidden();
  await q.fill('barar power x50g');
  await expect(choice).toHaveText('¿Buscabas Barra Power 50 g?');
  await choice.click();
  await expect(page.locator('article')).toHaveCount(1);
  await expect(page.locator('article')).toHaveAttribute('data-product', 'BPO');
  await page.locator('[data-detail=BPO]').press('Enter');
  await expect(page.locator('#profile')).toContainText('50 g');
  await expect(page.locator('#detail-buy')).toContainText('1.450');
});
