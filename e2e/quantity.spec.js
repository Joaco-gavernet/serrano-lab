import { test, expect, start, add } from './shop.js';
import AxeBuilder from '@axe-core/playwright';
async function editor(page) {
  await start(page);
  await add(page, 'ANP');
  await page.locator('#basket').click();
  await expect(page.locator('#submit')).toContainText('21.500');
  await page.locator('[data-quantity=ANP]').click();
  return page.getByRole('textbox', { name: 'Unidades' });
}
test('edit a wholesale quantity by keyboard and update all totals before confirming', async ({ page }) => {
  const count = await editor(page);
  await expect(count).toBeFocused();
  await expect(count).toHaveValue('1');
  await count.pressSequentially('12');
  await expect(page.locator('#quantity-save')).toContainText('258.000');
  await count.press('Enter');
  await expect(page.locator('#submit')).toContainText('258.000');
  await expect(page.locator('[data-quantity=ANP]')).toBeFocused();
  await expect(page.locator('#count')).toHaveText('12');
  await expect(page.locator('#progress')).toContainText('envío gratis');
  await page.locator('#close').click();
  await expect(page.locator('[data-product=ANP] .stepper b')).toHaveText('12');
  await page.reload();
  await expect(page.locator('#count')).toHaveText('12');
});
test('invalid whole packs and Escape leave a draft unchanged on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  const count = await editor(page);
  for (const value of ['0', '-2', '1,5', '1e1', '999', '']) {
    await count.fill(value);
    await count.press('Enter');
    await expect(page.locator('#quantity-error')).toContainText('entero');
    await expect(count).toHaveAttribute('aria-invalid', 'true');
  }
  await count.fill('4');
  await expect(page.locator('#quantity-error')).toBeEmpty();
  const box = await page.locator('#quantity-save').boundingBox();
  expect(box.y + box.height).toBeLessThanOrEqual(568);
  expect(await page.locator('#quantity').evaluate((dialog) => dialog.scrollWidth <= dialog.clientWidth)).toBe(
    true,
  );
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  await count.press('Escape');
  await expect(page.locator('#quantity')).toBeHidden();
  await expect(page.locator('#submit')).toContainText('21.500');
  await expect(page.locator('#count')).toHaveText('1');
});
test('a quantity edit cannot erase a newer change in the other tab', async ({ page, context }) => {
  const count = await editor(page);
  await count.fill('6');
  const other = await context.newPage();
  await start(other);
  await add(other, 'ANP');
  await expect(page.locator('#count')).toHaveText('2');
  await page.locator('#quantity-save').click();
  await expect(page.locator('#toast')).toContainText('cantidad cambió');
  await expect(page.locator('#submit')).toContainText('43.000');
  await expect(page.locator('#count')).toHaveText('2');
  await expect(other.locator('#count')).toHaveText('2');
});
