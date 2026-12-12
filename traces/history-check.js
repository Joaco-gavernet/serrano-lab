import { createShop } from '../server.js';
import { firefox, expect } from '@playwright/test';
import { once } from 'node:events';
const server = createShop(':memory:');
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const browser = await firefox.launch();
const get = async (p) =>
  p.evaluate(() => ({
    search: location.search,
    q: document.querySelector('#query').value,
    n: document.querySelectorAll('#search-choices button').length,
    items: [...document.querySelectorAll('article')].map((e) => e.dataset.product),
    status: document.querySelector('#status').textContent,
  }));
const summary = { immediate: 0, confirmed: 0 };
try {
  const ctx = await browser.newContext({ locale: 'es-AR', viewport: { width: 1366, height: 860 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(9000);
  for (let i = 0; i < 40; i++) {
    const mode = i % 2 ? 'confirmed' : 'immediate';
    await p.goto('http://127.0.0.1:' + server.address().port + '/?peso=500+g&hasta=6000');
    await p.locator('article').first().waitFor();
    const q = p.locator('#query'),
      choices = p.locator('#search-choices button');
    await q.fill('granloas 500 g');
    await expect(choices).toHaveCount(1);
    await expect(choices.first()).toContainText('Granola Golden');
    await expect(choices.first()).toContainText('500 g');
    await expect(p.locator('#suggest-query')).toBeHidden();
    await choices.first().click();
    await expect(p.locator('article')).toHaveAttribute('data-product', 'G05');
    await expect(p.locator('#active-filters')).toContainText('500 g');
    await expect(p.locator('#active-filters')).toContainText('6.000');
    await p.goBack();
    const before = p.url().split('/?').at(-1);
    if (mode === 'confirmed') {
      await expect(q).toHaveValue('granloas 500 g');
      await expect(choices).toHaveCount(1);
    }
    await p.reload();
    await p.locator('#categories a').first().waitFor();
    const state = await get(p);
    if (state.n !== 1 || state.q !== 'granloas 500 g') summary[mode]++;
    console.log('CASE', i, mode, before, JSON.stringify(state));
  }
} finally {
  console.log('Misses', JSON.stringify(summary));
  await browser.close();
  server.closeAllConnections();
  server.close();
}
