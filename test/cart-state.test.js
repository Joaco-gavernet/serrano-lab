import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanCart, addItems, lines } from '../public/cart-state.js';
const products = [
  { sku: 'A', stock: 3 },
  { sku: 'B', stock: 0 },
  { sku: 'C', stock: 2 },
];

test('restores only known, available and safe quantities', () => {
  for (const x of [null, '', [], { A: -1, B: 2, C: 1.5 }, { A: '2', Z: 55 }])
    assert.deepEqual(cleanCart(x, products), {});
  assert.deepEqual(cleanCart({ A: 45, C: 2 }, products), { A: 3, C: 2 });
});
test('commits every requested change or none of them', () => {
  const saved = Object.freeze({ A: 1 });
  assert.deepEqual(
    addItems(
      saved,
      [
        { sku: 'A', quantity: 2 },
        { sku: 'C', quantity: 2 },
      ],
      products,
    ),
    { A: 3, C: 2 },
  );
  assert.equal(
    addItems(
      saved,
      [
        { sku: 'A', quantity: 2 },
        { sku: 'C', quantity: 3 },
      ],
      products,
    ),
    null,
  );
  assert.deepEqual(addItems(saved, [{ sku: 'A', quantity: -1 }], products), {});
  assert.equal(addItems(saved, [{ sku: 'A', quantity: -2 }], products), null);
  assert.deepEqual(lines(saved), [{ sku: 'A', quantity: 1 }]);
});
test('the same products always have the same checkout order', () => {
  assert.deepEqual(lines({ C: 2, A: 1 }), lines({ A: 1, C: 2 }));
});
