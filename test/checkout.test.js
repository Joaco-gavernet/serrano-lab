import assert from 'node:assert/strict';
import test from 'node:test';
import { quote } from '../lib/checkout.js';

const products = [
  { sku: 'A', name: 'Aceite', price: 5_000, stock: 10 },
  { sku: 'B', name: 'Arroz', price: 5_001, stock: 3 },
  { sku: 'C', name: 'Caja', price: 55_555, stock: 1 },
  { sku: 'D', name: 'Caja chica', price: 55_554, stock: 1 },
  { sku: 'E', name: 'Sin stock', price: 5_000, stock: 0 },
  { sku: 'F', name: 'Pack chico', price: 9_999, stock: 1 },
];

const pickup = { delivery: 'pickup', items: [{ sku: 'A', quantity: 2 }] };
const shipping = { delivery: 'ship', postalCode: '0123', coupon: 'MAYOR10' };

test('accepts pickup at the minimum subtotal', () => {
  assert.deepEqual(quote(products, pickup), {
    items: [{ sku: 'A', quantity: 2, unitPrice: 5_000 }],
    subtotal: 10_000,
    discount: 0,
    shipping: 0,
    total: 10_000,
  });
});

test('floors the coupon discount and preserves item order', () => {
  const order = {
    ...pickup,
    items: [
      { sku: 'B', quantity: 1 },
      { sku: 'A', quantity: 1 },
    ],
    coupon: 'MAYOR10',
  };
  assert.deepEqual(quote(products, order), {
    items: [
      { sku: 'B', quantity: 1, unitPrice: 5_001 },
      { sku: 'A', quantity: 1, unitPrice: 5_000 },
    ],
    subtotal: 10_001,
    discount: 1_000,
    shipping: 0,
    total: 9_001,
  });
});

test('ships free at exactly 50,000 pesos after the discount', () => {
  const order = { ...shipping, items: [{ sku: 'C', quantity: 1 }] };
  assert.equal(quote(products, order).shipping, 0);
  assert.equal(quote(products, order).total, 50_000);
});

test('charges shipping one peso below the discounted threshold', () => {
  const order = { ...shipping, items: [{ sku: 'D', quantity: 1 }] };
  assert.equal(quote(products, order).shipping, 3_500);
  assert.equal(quote(products, order).total, 53_499);
});

test('rejects invalid orders with Spanish messages and stable error codes', () => {
  const cases = [
    [null, 'INVALID_ORDER', 'El pedido no es válido.'],
    [{ ...pickup, items: [] }, 'INVALID_ITEMS', 'Agregá al menos un producto al pedido.'],
    [{ ...pickup, delivery: 'other' }, 'INVALID_DELIVERY', 'Elegí retiro o envío.'],
    [
      { ...pickup, ...shipping, postalCode: undefined },
      'INVALID_POSTAL_CODE',
      'Ingresá un código postal de 4 dígitos.',
    ],
    [
      { ...pickup, ...shipping, postalCode: '1234\n' },
      'INVALID_POSTAL_CODE',
      'Ingresá un código postal de 4 dígitos.',
    ],
    [{ ...pickup, coupon: 'OTHER' }, 'INVALID_COUPON', 'El cupón no es válido.'],
    [{ ...pickup, items: [null] }, 'INVALID_SKU', 'El código de producto no es válido.'],
    [
      { ...pickup, items: [...pickup.items, ...pickup.items] },
      'DUPLICATE_SKU',
      'El pedido tiene productos repetidos.',
    ],
    [
      { ...pickup, items: [{ sku: 'UNKNOWN', quantity: 1 }] },
      'UNKNOWN_SKU',
      'Uno de los productos no existe.',
    ],
    [
      { ...pickup, items: [{ sku: 'A', quantity: 11 }] },
      'OUT_OF_STOCK',
      'No hay suficiente stock para completar el pedido.',
    ],
    [
      { ...pickup, items: [{ sku: 'E', quantity: 1 }] },
      'OUT_OF_STOCK',
      'No hay suficiente stock para completar el pedido.',
    ],
    [
      { ...pickup, items: [{ sku: 'F', quantity: 1 }] },
      'MINIMUM_SUBTOTAL',
      'La compra mínima es de $10.000.',
    ],
  ];
  for (const [order, code, message] of cases) {
    assert.throws(() => quote(products, order), { code, message });
  }
});

test('rejects nonpositive, fractional, nonnumeric, and unsafe quantities', () => {
  for (const quantity of [0, -1, 1.5, '2', NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    const order = { ...pickup, items: [{ sku: 'A', quantity }] };
    assert.throws(() => quote(products, order), {
      code: 'INVALID_QUANTITY',
      message: 'La cantidad debe ser un número entero positivo válido.',
    });
  }
});

test('rejects subtotals above the safe integer limit', () => {
  const expensiveProducts = [{ sku: 'A', price: Number.MAX_SAFE_INTEGER, stock: 2 }];
  assert.throws(() => quote(expensiveProducts, pickup), {
    code: 'INVALID_AMOUNT',
    message: 'No se pudo calcular el importe del pedido.',
  });
});
