import { test as base, expect } from '@playwright/test';
import { once } from 'node:events';
import { createShop } from '../server.js';

export const test = base.extend({
  baseURL: async ({}, use) => {
    const server = createShop(':memory:');
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      await use('http://127.0.0.1:' + server.address().port);
    } finally {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    }
  },
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await use(page);
    expect(errors).toEqual([]);
  },
});
export { expect };
export const add = (page, sku) => page.locator(`article [data-sku="${sku}"][data-delta="1"]`).click();
export const start = async (page, path = '/') => {
  await page.goto(path);
  await expect(page.locator('#grid article').first()).toBeVisible();
};
export async function chooseDelivery(page, postal = '1900') {
  await page.locator('#delivery label').last().click();
  await page.locator('#postal').fill(postal);
}
export async function openQuick(page) {
  await page.locator('footer [data-open=quick]').click();
  await expect(page.locator('#quick')).toBeVisible();
}
