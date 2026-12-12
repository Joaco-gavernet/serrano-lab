import { test, expect, start, add, chooseDelivery } from './shop.js';
import AxeBuilder from '@axe-core/playwright';
for (const w of [
  320, 375, 390, 430, 640, 641, 740, 741, 768, 840, 1024, 1060, 1061, 1210, 1211, 1280, 1440, 1920,
]) {
  test('no horizontal overflow or clipped cart button at ' + w + 'px', async ({ page }) => {
    await page.setViewportSize({ width: w, height: w < 900 ? 800 : 950 });
    await start(page);
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('.hero img')).toHaveJSProperty('complete', true);
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(w);
    const clipped = await page
      .locator('.buy,.product,.top-row,.tools')
      .evaluateAll((els) =>
        els.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.className),
      );
    expect(clipped).toEqual([]);
    await add(page, 'HSE');
    await page.locator('#basket').click();
    await chooseDelivery(page);
    await expect(page.locator('#submit')).toContainText('39.700');
    expect(await page.locator('#cart').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBeTruthy();
    const button = await page.locator('#submit').boundingBox();
    expect(button.y + button.height).toBeLessThanOrEqual(w < 900 ? 800 : 950);
  });
}
test('mobile order bar does not cover the last shopping control', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 640 });
  await start(page);
  await add(page, 'PIS');
  await page.locator('article:last-child [data-sku=HSE]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#count')).toHaveText('2');
  const focus = await page.locator('article:last-child [data-delta="1"]').boundingBox();
  const cart = await page.locator('#floating-cart').boundingBox();
  expect(focus.y + focus.height).toBeLessThanOrEqual(cart.y);
  await page.locator('#floating-cart').click();
  await expect(page.locator('#submit')).toContainText('75.100');
});
test('product, help and checkout views meet the automated accessibility checks', async ({ page }) => {
  await start(page);
  async function scan(view) {
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(document.getAnimations().map((anim) => anim.finished.catch(() => {})));
    });
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const failures = results.violations.map((v) => [v.id, v.nodes.slice(0, 2).map((n) => n.target)]);
    expect.soft(failures, view).toEqual([]);
  }
  await scan('store');
  await page.locator('#filter').click();
  await scan('filters');
  await page.keyboard.press('Escape');
  await page.locator('.links [data-open=quick]').click();
  await scan('quick');
  await page.keyboard.press('Escape');
  await page.locator('.links [data-help]').click();
  await scan('help');
  await page.keyboard.press('Escape');
  await page.locator('[data-detail=PIS]').click();
  await scan('detail');
  await page.locator('#detail-buy').click();
  await page.locator('#basket').click();
  await chooseDelivery(page);
  await expect(page.locator('#submit')).toContainText('42.400');
  await scan('cart');
});
