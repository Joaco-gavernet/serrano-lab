import assert from 'node:assert/strict';
import test from 'node:test';
import { products } from '../lib/products.js';
import { suggestPack } from '../public/terms.js';

const pack = (sku, price, stock = 1) => ({ sku, price, stock });

test('suggests the cheapest single pack that reaches the minimum in the real catalog', () => {
  assert.deepEqual(suggestPack(products, { BPO: 3 }, 'pickup', 'MAYOR10'), {
    sku: 'GPO',
    saving: 0,
  });
  assert.equal(suggestPack(products, { G10: 1 }, 'pickup', 'MAYOR10'), null);
  assert.equal(suggestPack(products, { G05: 9 }, 'ship'), null);
});

test('uses the pre-coupon minimum and prefers a pack already in the cart at equal prices', () => {
  const catalog = [pack('A', 5_000), pack('B', 5_000, 2), pack('C', 4_999), pack('D', 5_001)];
  const cart = Object.freeze({ B: 1 });

  assert.deepEqual(suggestPack(catalog, cart, 'ship', 'MAYOR10'), { sku: 'B', saving: 0 });
  catalog[1] = pack('B', 5_000);
  assert.deepEqual(suggestPack(catalog, cart, 'pickup'), { sku: 'A', saving: 0 });
  assert.equal(suggestPack(catalog.slice(1, 3), cart, 'pickup'), null);
  assert.equal(suggestPack(catalog, {}, 'ship'), null);
});

test('suggests a pack at the discounted free shipping threshold with the real saving', () => {
  const catalog = [pack('BASE', 53_055), pack('SHORT', 2_499), pack('FIT', 2_500)];
  assert.deepEqual(suggestPack(catalog, { BASE: 1 }, 'ship', 'MAYOR10'), {
    sku: 'FIT',
    saving: 1_250,
  });
  assert.equal(suggestPack(catalog, { BASE: 1 }, 'ship'), null);
  assert.equal(suggestPack(catalog, { BASE: 1 }, 'pickup', 'MAYOR10'), null);
});

test('does not suggest a shipping pack when the final price stays the same or rises', () => {
  const catalog = [pack('BASE', 46_500), pack('EVEN', 3_500), pack('EXTRA', 3_501)];
  assert.equal(suggestPack(catalog, { BASE: 1 }, 'ship'), null);
  assert.equal(suggestPack([catalog[0], catalog[2]], { BASE: 1 }, 'ship'), null);
});

test('suggests the least expensive pack when more than one lowers the shipped total', () => {
  const catalog = [pack('BASE', 47_000), pack('EXTRA', 3_100), pack('FIT', 3_000), pack('OUT', 3_000, 0)];
  assert.deepEqual(suggestPack(catalog, { BASE: 1 }, 'ship'), { sku: 'FIT', saving: 500 });
});
