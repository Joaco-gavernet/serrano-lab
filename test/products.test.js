import assert from 'node:assert/strict';
import test from 'node:test';
import { products } from '../lib/products.js';
import { selectProducts } from '../public/catalog.js';

test('demo products have unique SKUs, positive prices, stock counts, and source links', () => {
  assert.equal(new Set(products.map(({ sku }) => sku)).size, products.length);

  for (const { sku, price, stock, source } of products) {
    assert.ok(typeof sku === 'string' && sku.trim(), 'SKU must be present');
    assert.ok(Number.isFinite(price) && price > 0, `${sku} must have a positive price`);
    assert.ok(Number.isInteger(stock) && stock >= 0, `${sku} must have a stock count`);
    const url = new URL(source);
    assert.equal(url.origin, 'https://www.instagram.com', `${sku} must link to Instagram`);
    assert.match(
      url.pathname,
      /^\/(?:serranomayorista\/(?:p|reel)\/[\w-]+|stories\/highlights\/\d+)\/$/,
      sku,
    );
  }
});

test('search returns both package sizes for Granola Golden', () => {
  const results = selectProducts(products, { query: 'granola golden' });
  assert.deepEqual(
    results.map(({ sku, unit }) => ({ sku, unit })),
    [
      { sku: 'G05', unit: '500 g' },
      { sku: 'G10', unit: '1 kg' },
    ],
  );
});

test('search finds accented, almond, and raisin products by SKU', () => {
  const queries = [
    ['caju', 'CAJ'],
    ['datiles', 'DAT'],
    ['bombón', 'CBO'],
    ['almendra non pareil', 'ANP'],
    ['rubias pasas', 'PRU'],
  ];

  for (const [query, sku] of queries) {
    assert.deepEqual(
      selectProducts(products, { query }).map((product) => product.sku),
      [sku],
      query,
    );
  }
});

test('availability excludes a matching product with zero stock', () => {
  const query = 'almendra con dano';
  assert.deepEqual(
    selectProducts(products, { query }).map(({ sku, stock }) => ({ sku, stock })),
    [{ sku: 'ADA', stock: 0 }],
  );
  assert.deepEqual(selectProducts(products, { query, available: true }), []);
});

test('search returns an empty array when no demo product matches', () => {
  assert.deepEqual(selectProducts(products, { query: 'cafe molido' }), []);
});
