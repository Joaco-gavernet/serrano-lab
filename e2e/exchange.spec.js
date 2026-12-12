import { test, expect, start, openQuick, chooseDelivery } from './shop.js';

async function fillList(page, items) {
  await start(page);
  await openQuick(page);
  await page.locator('#paste').fill(items);
  await page.locator('#add-list').click();
  await expect(page.locator('#cart')).toBeVisible();
}
test('an optional pack swap preserves weight and can be undone with the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 670 });
  await fillList(page, 'G05 5');
  await expect(page.locator('#submit')).toContainText('26.500');
  const swap = page.locator('#swap-pack');
  await expect(swap).toContainText('1.200');
  await expect(swap).toContainText('4 × 500 g');
  await expect(swap).toContainText('2 × 1 kg');
  await expect(page.locator('#count')).toHaveText('5');
  await swap.getByRole('button').press('Enter');
  await expect(page.locator('#submit')).toContainText('25.300');
  await expect(page.locator('[data-quantity=G05]')).toHaveText('1');
  await expect(page.locator('[data-quantity=G10]')).toHaveText('2');
  await expect(swap).toBeHidden();
  await expect(page.locator('#count')).toHaveText('3');
  expect(await page.locator('#cart').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
  await page.locator('#toast button').press('Enter');
  await expect(page.locator('#submit')).toContainText('26.500');
  await expect(page.locator('#count')).toHaveText('5');
  await expect(page.locator('[data-quantity=G10]')).toHaveCount(0);
});
test('a partial exchange keeps free delivery when a full swap costs more', async ({ page }) => {
  await fillList(page, 'G05 6\nNXL 1');
  const swap = page.locator('#swap-pack');
  await expect(swap).toContainText('1.800');
  await chooseDelivery(page);
  await expect(page.locator('#submit')).toContainText('51.500');
  await expect(swap).toContainText('1.200');
  await swap.getByRole('button').click();
  await expect(page.locator('#submit')).toContainText('50.300');
  await expect(page.locator('#delivery-fee')).toHaveText('Gratis');
  await expect(page.locator('[data-quantity=G05]')).toHaveText('2');
  await expect(page.locator('[data-quantity=G10]')).toHaveText('2');
  await expect(swap).toBeHidden();
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation')).toContainText('50.300');
  await expect(page.locator('#confirmation')).toContainText('Gratis');
});
test('a fee cancels a false saving at exactly the free delivery minimum', async ({ page }) => {
  await fillList(page, 'G05 6\nCAJ 1');
  await expect(page.locator('#swap-pack')).toBeVisible();
  await chooseDelivery(page);
  await expect(page.locator('#submit')).toContainText('50.000');
  await expect(page.locator('#swap-pack')).toBeHidden();
  await expect(page.locator('#suggest-pack')).toBeHidden();
  await page.locator('#offer summary').click();
  await page.locator('#coupon').fill('MAYOR10');
  await page.locator('#apply-coupon').click();
  await expect(page.locator('#submit')).toContainText('48.500');
  await expect(page.locator('#swap-pack')).toContainText('1.620');
  await page.locator('#swap-pack button').click();
  await expect(page.locator('#submit')).toContainText('46.880');
});
