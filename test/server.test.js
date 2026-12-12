import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createShop } from '../server.js';
import { selectProducts } from '../public/catalog.js';

async function withServer(run) {
  const server = createShop(':memory:');
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(base);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  }
}
const post = (base, path, body, key) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(key ? { 'idempotency-key': key } : {}) },
    body: JSON.stringify(body),
  });
const order = { items: [{ sku: 'ANP', quantity: 1 }], delivery: 'pickup', expectedTotal: 21500 };

test('catalog response supports real search and availability narrowing', async () =>
  withServer(async (base) => {
    assert.deepEqual(await (await fetch(base + '/health')).json(), { status: 'ok' });
    const catalog = await (await fetch(base + '/api/products')).json();
    const matches = selectProducts(catalog, { query: 'almendra', available: true });
    assert.ok(matches.length > 0 && matches.length < catalog.length);
    assert.ok(matches.every((item) => item.name.includes('Almendra') && item.stock > 0));
    assert.equal((await fetch(base + '/lib/products.js')).status, 404);
  }));

test('validates malformed, oversized and invalid requests safely', async () =>
  withServer(async (base) => {
    let response = await fetch(base + '/api/quote', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{',
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).code, 'INVALID_JSON');
    response = await fetch(base + '/api/quote', { method: 'POST', body: '{}' });
    assert.equal(response.status, 415);
    response = await fetch(base + '/api/quote', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: ' '.repeat(32769),
    });
    assert.equal(response.status, 413);
    response = await post(base, '/api/quote', {});
    assert.equal((await response.json()).code, 'INVALID_ITEMS');
    response = await post(base, '/api/orders', order);
    assert.equal((await response.json()).code, 'INVALID_KEY');
  }));

test('quotes, replays orders, and reports payment timeouts without stock loss', async () =>
  withServer(async (base) => {
    const quoteResponse = await post(base, '/api/quote', order);
    assert.equal(quoteResponse.status, 200);
    assert.equal((await quoteResponse.json()).total, 21500);
    const before = await (await fetch(base + '/api/products')).json();
    const timeout = await post(base, '/api/orders', { ...order, payment: 'timeout' }, 'timeout');
    assert.equal(timeout.status, 504);
    assert.equal((await timeout.json()).code, 'PAYMENT_TIMEOUT');
    const afterTimeout = await (await fetch(base + '/api/products')).json();
    assert.equal(afterTimeout.find((p) => p.sku === 'ANP').stock, before.find((p) => p.sku === 'ANP').stock);
    const first = await post(base, '/api/orders', order, 'first');
    assert.equal(first.status, 200);
    const receipt = await first.json();
    assert.ok(receipt.id);
    assert.deepEqual(await (await post(base, '/api/orders', order, 'first')).json(), receipt);
    const after = await (await fetch(base + '/api/products')).json();
    assert.equal(after.find((p) => p.sku === 'ANP').stock, before.find((p) => p.sku === 'ANP').stock - 1);
    assert.equal((await post(base, '/api/orders', { ...order, payment: 'declined' }, 'first')).status, 409);
  }));

test('stale price returns 409 without reducing stock and quote remains independent', async () =>
  withServer(async (base) => {
    const before = await (await fetch(base + '/api/products')).json();
    const stale = await post(base, '/api/orders', { ...order, expectedTotal: 1 }, 'stale');
    assert.equal(stale.status, 409);
    const failure = await stale.json();
    assert.equal(failure.code, 'PRICE_CHANGED');
    assert.match(failure.message, /revis/i);
    const after = await (await fetch(base + '/api/products')).json();
    assert.equal(after.find((p) => p.sku === 'ANP').stock, before.find((p) => p.sku === 'ANP').stock);
    const { expectedTotal, ...quoteRequest } = order;
    assert.equal((await post(base, '/api/quote', quoteRequest)).status, 200);
    const missing = await post(base, '/api/orders', quoteRequest, 'missing');
    assert.equal(missing.status, 400);
    assert.equal((await missing.json()).code, 'INVALID_EXPECTED_TOTAL');
  }));
