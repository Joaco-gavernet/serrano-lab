import assert from 'node:assert/strict';
import test from 'node:test';
import { parseQuickOrder } from '../public/quick-order.js';

const products = Object.freeze([
  Object.freeze({ sku: 'PIS', name: 'Pistacho', stock: 18 }),
  Object.freeze({ sku: 'ANP', name: 'Almendra', stock: 52 }),
  Object.freeze({ sku: 'G05', name: 'Granola', stock: 43 }),
]);

test('reads spreadsheet separators and combines exact SKUs in first appearance order', () => {
  const cart = Object.freeze({ G05: 6 });
  const result = parseQuickOrder(' g05\t2\r\nANP, 3\r\n\r\nPIS ; 1\r\n G05  04 ', products, cart);

  assert.deepEqual(result, {
    items: [
      { sku: 'G05', quantity: 6 },
      { sku: 'ANP', quantity: 3 },
      { sku: 'PIS', quantity: 1 },
    ],
    errors: [],
  });
  assert.deepEqual(cart, { G05: 6 });
});

test('rejects a duplicate that exceeds stock when added to the existing cart', () => {
  assert.deepEqual(parseQuickOrder('PIS 3\npis 1', products, { PIS: 15 }), {
    items: [],
    errors: ['Línea 2: No hay stock suficiente para PIS.'],
  });
});

test('accepts the exact stock limit and rejects further additions', () => {
  assert.deepEqual(parseQuickOrder('PIS 3', products, { PIS: 15 }), {
    items: [{ sku: 'PIS', quantity: 3 }],
    errors: [],
  });
  assert.deepEqual(parseQuickOrder('PIS 9\nPIS 10', products, {}), {
    items: [],
    errors: ['Línea 2: No hay stock suficiente para PIS.'],
  });
});

test('reports line numbers and discards all additions when any line is invalid', () => {
  assert.deepEqual(parseQuickOrder('PIS 1\n\nAN 2\nG05\nANP 3 4\nANP,,2\n,2', products, {}), {
    items: [],
    errors: [
      'Línea 3: SKU desconocido.',
      'Línea 4: Ingresá un SKU y una cantidad.',
      'Línea 5: Ingresá un SKU y una cantidad.',
      'Línea 6: Ingresá un SKU y una cantidad.',
      'Línea 7: Ingresá un SKU y una cantidad.',
    ],
  });
});

test('rejects zero and quantities outside positive safe decimal integers', () => {
  const input = ['0', '-1', '+1', '1.5', '0x2', '2e1', '9007199254740992']
    .map((value) => `PIS ${value}`)
    .join('\n');
  assert.deepEqual(parseQuickOrder(input, products, {}), {
    items: [],
    errors: Array.from(
      { length: 7 },
      (_, index) => `Línea ${index + 1}: Ingresá una cantidad entera mayor que cero.`,
    ),
  });
});

test('rejects empty pastes and enforces character and line limits', () => {
  assert.deepEqual(parseQuickOrder(' \n ', products, {}), {
    items: [],
    errors: ['Pegá al menos una línea con SKU y cantidad.'],
  });
  assert.deepEqual(parseQuickOrder(' '.repeat(4_097), products, {}), {
    items: [],
    errors: ['Pegá hasta 4.096 caracteres.'],
  });
  assert.deepEqual(parseQuickOrder('\n'.repeat(100) + 'PIS 1', products, {}), {
    items: [],
    errors: ['Pegá hasta 100 líneas.'],
  });
  assert.deepEqual(parseQuickOrder('\n'.repeat(99) + 'PIS 1', products, {}), {
    items: [{ sku: 'PIS', quantity: 1 }],
    errors: [],
  });
});

import { listFragment, readFragment } from '../public/quick-order.js';
import { products as catalog } from '../lib/products.js';
test('the full order fits in one link that preserves only products and unit counts', () => {
  const items = catalog
    .filter((p) => p.stock)
    .map((p) => ({ sku: p.sku, quantity: p.stock, unitPrice: p.price }));
  const fragment = listFragment(items);
  assert(fragment.length < 512);
  const text = readFragment(fragment, catalog.length);
  const received = parseQuickOrder(text, catalog);
  assert.deepEqual(received.errors, []);
  assert.deepEqual(
    received.items,
    items.map(({ sku, quantity }) => ({ sku, quantity })),
  );
});
test('a malformed list cannot introduce zero, repeats, decimals or extra fields', () => {
  for (const bad of [
    '',
    '#lista=',
    '#lista=G05:0',
    '#lista=G05:1.5',
    '#lista=G05:2,G05:1',
    '#lista=G10:1&coupon=MAYOR10',
    '#lista=BPO:1%0ACA J:1',
    '#lista=G10:1,' + 'a'.repeat(600),
    '#lista=G05:1,BPO:2,ANP:2,CAJ:3',
  ])
    assert.equal(readFragment(bad, 3), null, bad);
});
