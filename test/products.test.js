import assert from 'node:assert/strict';
import test from 'node:test';
import { products } from '../lib/products.js';
import { selectProducts, pricePerKg } from '../public/catalog.js';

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

test('searches by exact SKU and applies the existing filters', () => {
  assert.deepEqual(
    selectProducts(products, { query: '  g05 ' }).map(({ sku }) => sku),
    ['G05'],
  );
  assert.deepEqual(selectProducts(products, { query: 'g0' }), []);
  assert.deepEqual(selectProducts(products, { query: 'ada', available: true }), []);
  assert.deepEqual(selectProducts(products, { query: 'g05', category: 'Desecados' }), []);
});

test('searches package sizes with spaces or hyphens', () => {
  for (const query of ['golden 500g', 'golden 500 g', 'golden-500-G']) {
    assert.deepEqual(
      selectProducts(products, { query }).map(({ sku }) => sku),
      ['G05'],
    );
  }
  assert.deepEqual(
    selectProducts(products, { query: 'golden 1 kg' }).map(({ sku }) => sku),
    ['G10'],
  );
  assert.deepEqual(
    selectProducts(products, { query: '50g' }).map(({ sku }) => sku),
    ['BPO'],
  );
});

test('searches Spanish plurals and cashew names', () => {
  const cases = [
    ['nueces chandler', ['NXL']],
    ['almendras non-pareil', ['ANP']],
    ['castaña de cajú', ['CAJ']],
    ['CASHEW', ['CAJ']],
    ['pistachos', ['PIS']],
  ];

  for (const [query, expected] of cases) {
    assert.deepEqual(
      selectProducts(products, { query }).map(({ sku }) => sku),
      expected,
      query,
    );
  }
});

test('calculates package prices per kilogram', () => {
  const cases = [
    ['NXL', 19700],
    ['G10', 10000],
    ['G05', 10600],
    ['BPO', 29000],
  ];

  for (const [sku, expected] of cases) {
    assert.equal(pricePerKg(products.find((product) => product.sku === sku)), expected, sku);
  }
});
