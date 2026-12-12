import { test, expect, add, start, chooseDelivery, openQuick } from './shop.js';

test('order with items added in reverse catalog order', async ({ page }) => {
  await start(page);
  await add(page, 'CAJ');
  await add(page, 'PIS');
  await page.locator('#basket').click();
  await expect(page.locator('#submit')).toContainText('57.100');
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation')).toContainText('Pedido confirmado');
  await expect(page.locator('#count')).toHaveText('0');
  await page.locator('#again').click();
  await expect(page.locator('#submit')).toContainText('57.100');
});
test('wrong postal code, invalid coupon, declined and timed out payments can all recover', async ({
  page,
}) => {
  await start(page);
  await add(page, 'CAJ');
  await expect(page.locator('#count')).toHaveText('1');
  await page.reload();
  await expect(page.locator('#count')).toHaveText('1');
  await page.locator('#basket').click();
  await chooseDelivery(page, '190');
  await page.locator('#submit').click();
  await expect(page.locator('#postal-error')).toContainText('4 dígitos');
  await page.locator('#postal').fill('0123');
  await expect(page.locator('#submit')).toContainText('21.700');
  await page.locator('#offer summary').click();
  await page.locator('#coupon').fill('BAD');
  await page.locator('#apply-coupon').click();
  await expect(page.locator('#coupon-error')).toContainText('inválido');
  await page.locator('#coupon').fill('  mayor10 ');
  await page.locator('#coupon').press('Enter');
  await expect(page.locator('#submit')).toContainText('19.880');
  for (const [payment, error] of [
    ['declined', 'rechazado'],
    ['timeout', 'demasiado'],
  ]) {
    await page.locator('#payment').selectOption(payment);
    await page.locator('#submit').click();
    await expect(page.locator('#error')).toContainText(error);
    await expect(page.locator('#count')).toHaveText('1');
  }
  await page.locator('#payment').selectOption('approved');
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation')).toContainText('19.880');
  await expect(page.locator('#count')).toHaveText('0');
});
test('minimum order supports a return to shopping and reversible removal', async ({ page }) => {
  await start(page);
  await add(page, 'G05');
  await page.locator('#basket').click();
  await expect(page.locator('#progress')).toContainText('4.700');
  await page.locator('#submit').click();
  await expect(page.locator('#cart')).not.toBeVisible();
  await add(page, 'G05');
  await page.locator('#basket').click();
  await expect(page.locator('#submit')).toContainText('10.600');
  await page.locator('[data-remove=G05]').click();
  await expect(page.locator('#cart-empty')).toBeVisible();
  await page.locator('#toast button').click();
  await expect(page.locator('#count')).toHaveText('2');
});
test('pasting an invalid spreadsheet is atomic even with existing items', async ({ page }) => {
  await start(page);
  await add(page, 'ACA');
  await openQuick(page);
  await page.locator('#paste').fill('ANP 2\nACA 1\naca 1');
  await page.locator('#add-list').click();
  await expect(page.locator('#paste-error')).toContainText('Línea 3');
  await expect(page.locator('#count')).toHaveText('1');
  await page.locator('#paste').fill('ANP\t2\naca;1');
  await page.locator('#add-list').click();
  await expect(page.locator('#count')).toHaveText('4');
  await expect(page.locator('#submit')).toContainText('79.000');
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation')).toContainText('Pedido confirmado');
});
test('one kilo qualifies at the exact minimum before coupon', async ({ page }) => {
  await start(page);
  await add(page, 'G10');
  await page.locator('#basket').click();
  await page.locator('#offer summary').click();
  await page.locator('#coupon').fill('MAYOR10');
  await page.locator('#apply-coupon').click();
  await expect(page.locator('#submit')).toContainText('9.000');
  await page.locator('#submit').click();
  await expect(page.locator('#confirmation')).toContainText('9.000');
});
