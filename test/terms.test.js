import assert from 'node:assert/strict';
import test from 'node:test';
import { products } from '../lib/products.js';
import { goldenSwap, suggestPack } from '../public/terms.js';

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

test('golden swap chooses a smaller swap when a full swap costs more after shipping', () => {
  const catalog = [pack('G05', 5_300, 8), pack('G10', 10_000, 4), pack('BASE', 9_999)];
  const cart = Object.freeze({ G05: 8, BASE: 1 });

  assert.deepEqual(goldenSwap(catalog, cart, 'ship'), { pairs: 3, saving: 1_800 });
  assert.deepEqual(goldenSwap(catalog, cart, 'pickup'), { pairs: 4, saving: 2_400 });
});

test('golden swap uses pairs, respects remaining stock and applies the coupon', () => {
  const cart = Object.freeze({ G05: 5, G10: 16 });

  assert.deepEqual(goldenSwap(products, cart, 'pickup', 'MAYOR10'), { pairs: 1, saving: 540 });
  assert.deepEqual(goldenSwap(products, { G05: 5 }, 'pickup'), { pairs: 2, saving: 1_200 });
  assert.equal(goldenSwap(products, { G05: 5, G10: 17 }, 'pickup'), null);
  assert.equal(goldenSwap(products, { G05: 1 }, 'pickup'), null);
  assert.equal(goldenSwap(products, { G05: 44 }, 'pickup'), null);
});

test('golden swap can lose free shipping when the final bill still falls', () => {
  const catalog = [pack('G05', 7_000, 8), pack('G10', 10_000, 4)];

  assert.deepEqual(goldenSwap(catalog, { G05: 8 }, 'ship'), { pairs: 4, saving: 12_500 });
});

test('golden swap returns no offer below the minimum or without positive savings', () => {
  const half = pack('G05', 3_000, 4);
  assert.equal(goldenSwap([half, pack('G10', 3_900)], { G05: 4 }, 'pickup'), null);
  assert.equal(goldenSwap([half, pack('G10', 6_000)], { G05: 4 }, 'pickup'), null);
  assert.equal(goldenSwap([half, pack('G10', 6_900)], { G05: 4 }, 'pickup'), null);
  assert.equal(goldenSwap([half], { G05: 4 }, 'pickup'), null);
  assert.equal(goldenSwap([pack('G10', 3_900)], { G05: 4 }, 'pickup'), null);
});

test('golden swap checks the shipping threshold after the coupon', () => {
  const catalog = [pack('G05', 6_000, 8), pack('G10', 11_000, 4), pack('BASE', 9_555)];

  assert.deepEqual(goldenSwap(catalog, { G05: 8, BASE: 1 }, 'ship', 'MAYOR10'), {
    pairs: 2,
    saving: 1_800,
  });
});
