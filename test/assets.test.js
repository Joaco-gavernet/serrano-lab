import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
import { products } from '../lib/products.js';
import { createShop } from '../server.js';
test('the shop serves all photos, typefaces and scripts and can revalidate them', async () => {
  const server = createShop(':memory:');
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const home = await (await fetch(base)).text();
    const files = [
      ...products.map((p) => '/photos/' + p.sku + '.webp'),
      ...home.matchAll(/(?:src|href)="(\/(?:photos|fonts)\/[^"]+|\/[^"]+\.(?:js|css|svg))"/g),
    ].map((m) => (typeof m === 'string' ? m : m[1]));
    for (const path of new Set(files)) {
      const response = await fetch(base + path);
      assert.equal(response.status, 200, path);
      const tag = response.headers.get('etag');
      assert.ok(tag);
      const data = Buffer.from(await response.arrayBuffer());
      assert.equal(data.length, Number(response.headers.get('content-length')));
      if (path.endsWith('.webp')) {
        assert.equal(response.headers.get('content-type'), 'image/webp');
        assert.equal(data.toString('ascii', 8, 12), 'WEBP');
      }
      assert.equal((await fetch(base + path, { headers: { 'if-none-match': tag } })).status, 304);
    }
    assert.equal((await fetch(base + '/lib/orders.js')).status, 404);
    assert.equal((await fetch(base + '/traces/records.js')).status, 404);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
