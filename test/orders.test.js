import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../lib/orders.js';

const products = [{ sku: 'A', name: 'Yerba', price: 100, stock: 3 }];
const quote = () => ({
  items: [{ sku: 'A', quantity: 2, unitPrice: 100 }],
  subtotal: 200,
  discount: 0,
  shipping: 0,
  total: 200,
});

test('a declined payment does not reduce stock', () => {
  const store = openStore(':memory:', products, quote);
  try {
    assert.throws(() => store.place('order-1', { payment: 'declined' }), { code: 'PAYMENT_DECLINED' });
    assert.equal(store.catalog()[0].stock, 3);
  } finally {
    store.close();
  }
});

import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

test('success and replay persist across restart without charging stock twice', () => {
  const dir = mkdtempSync(join(tmpdir(), 'orders-'));
  const file = join(dir, 'orders.sqlite');
  try {
    let calls = 0;
    const calculate = (...args) => {
      calls++;
      return quote(...args);
    };
    let store = openStore(file, products, calculate);
    const receipt = store.place('order-1', { items: [{ sku: 'A', quantity: 2 }] });
    assert.equal(store.catalog()[0].stock, 1);
    store.close();
    store = openStore(file, products, calculate);
    assert.deepEqual(store.place('order-1', { items: [{ quantity: 2, sku: 'A' }] }), receipt);
    assert.equal(calls, 1);
    assert.equal(store.catalog()[0].stock, 1);
    assert.throws(() => store.place('order-1', { items: [{ sku: 'A', quantity: 1 }] }), {
      code: 'IDEMPOTENCY_CONFLICT',
    });
    store.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('payment errors and insufficient stock leave all stock unchanged', () => {
  const store = openStore(':memory:', products, quote);
  try {
    assert.throws(() => store.place('timeout', { payment: 'timeout' }), { code: 'PAYMENT_TIMEOUT' });
    assert.throws(() => store.place('invalid', { payment: 'unknown' }), { code: 'INVALID_PAYMENT' });
    assert.throws(() => store.place('', {}), { code: 'INVALID_KEY' });
    store.place('success', {});
    assert.throws(() => store.place('too-many', {}), { code: 'OUT_OF_STOCK' });
    assert.equal(store.catalog()[0].stock, 1);
  } finally {
    store.close();
  }
});

test('a later item failing rolls back earlier stock changes', () => {
  const twoProducts = [...products, { sku: 'B', name: 'Mate', price: 100, stock: 1 }];
  const multiQuote = () => ({
    ...quote(),
    items: [
      { sku: 'A', quantity: 1, unitPrice: 100 },
      { sku: 'B', quantity: 2, unitPrice: 100 },
    ],
  });
  const store = openStore(':memory:', twoProducts, multiQuote);
  try {
    assert.throws(() => store.place('order', {}), { code: 'OUT_OF_STOCK' });
    assert.deepEqual(
      store.catalog().map((product) => product.stock),
      [3, 1],
    );
  } finally {
    store.close();
  }
});
