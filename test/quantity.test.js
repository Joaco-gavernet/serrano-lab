import test from 'node:test';
import assert from 'node:assert/strict';
import { createBasket } from '../public/cart-state.js';

function setup(initial = {}) {
  const values = new Map([['serrano.purchase', JSON.stringify(initial)]]);
  const listeners = [];
  let tail = Promise.resolve();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  });
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { addEventListener: (_, fn) => listeners.push(fn) },
  });
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      locks: {
        request: (_, work) => {
          const result = tail.then(work);
          tail = result.catch(() => {});
          return result;
        },
      },
    },
  });
  const make = () => {
    const changes = [],
      warnings = [];
    const basket = createBasket(
      (...args) => changes.push(args),
      (message) => warnings.push(message),
    );
    basket.setCatalog([
      { sku: 'A', stock: 5 },
      { sku: 'B', stock: 3 },
    ]);
    return { basket, changes, warnings };
  };
  return { make };
}

test('sets an existing quantity and preserves other lines', async () => {
  const { make } = setup({ cart: { A: 2, B: 1 } });
  const { basket } = make();
  assert.equal(await basket.setQuantity('A', 2, 5), true);
  assert.deepEqual(basket.cart, { A: 5, B: 1 });
});

test('stale edits across tabs preserve the latest update and refresh the buyer', async () => {
  const { make } = setup({ cart: { A: 2, B: 1 } });
  const first = make(),
    second = make();
  assert.equal(await first.basket.setQuantity('A', 2, 3), true);
  assert.equal(await second.basket.setQuantity('A', 2, 4), false);
  assert.deepEqual(second.basket.cart, { A: 3, B: 1 });
  assert.equal(second.changes.length, 1);
  assert.ok(second.warnings[0]);
});

test('refuses missing, invalid, out-of-stock and pending edits', async () => {
  const { make } = setup({ cart: { A: 2, B: 1 } });
  const { basket, warnings, changes } = make();
  for (const [sku, expected, quantity] of [
    ['Z', 0, 1],
    ['A', 2, 0],
    ['A', 2, 1.5],
    ['A', 2, '3'],
    ['A', 2, 6],
  ]) {
    assert.equal(await basket.setQuantity(sku, expected, quantity), false);
  }
  assert.deepEqual(basket.cart, { A: 2, B: 1 });
  assert.equal(warnings.length, 5);
  assert.equal(changes.length, 5);
  const pending = {
    key: '12345678-1234-4123-8123-123456789012',
    body: { items: [{ sku: 'A', quantity: 2 }], delivery: 'pickup', expectedTotal: 100 },
  };
  const locked = setup({ cart: { A: 2, B: 1 }, pending }).make();
  assert.equal(await locked.basket.setQuantity('A', 2, 3), false);
  assert.deepEqual(locked.basket.cart, { A: 2, B: 1 });
  assert.equal(locked.warnings.length, 1);
  assert.equal(locked.changes.length, 1);
});

test('a stale offer cannot change a different line or undo a later order', async () => {
  const { make } = setup({ cart: { A: 2, B: 1 } });
  const first = make(),
    second = make();
  const old = [
    { sku: 'A', quantity: 2 },
    { sku: 'B', quantity: 1 },
  ];
  const swap = [
    { sku: 'A', quantity: -2 },
    { sku: 'B', quantity: 1 },
  ];
  assert.equal(await first.basket.setQuantity('B', 1, 2), true);
  assert.equal(await second.basket.change(swap, old), false);
  assert.deepEqual(second.basket.cart, { A: 2, B: 2 });
  assert.equal(
    await second.basket.change(swap, [
      { sku: 'A', quantity: 2 },
      { sku: 'B', quantity: 2 },
    ]),
    true,
  );
  assert.equal(await first.basket.setQuantity('B', 3, 1), true);
  assert.equal(
    await second.basket.change(
      [
        { sku: 'A', quantity: 2 },
        { sku: 'B', quantity: -1 },
      ],
      [{ sku: 'B', quantity: 3 }],
    ),
    false,
  );
  assert.deepEqual(second.basket.cart, { B: 1 });
});
