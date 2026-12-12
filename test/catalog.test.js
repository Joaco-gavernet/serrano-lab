import assert from 'node:assert/strict';
import test from 'node:test';
import { products as demoProducts } from '../lib/products.js';
import { selectProducts, suggestSearch } from '../public/catalog.js';

const products = [
  { sku: 'M', name: 'Molino manual', price: 42, stock: 2, category: 'Café' },
  { sku: 'Z', name: 'Zumo de limón', price: 8, stock: 0, category: 'Bebidas' },
  { sku: 'G', name: 'Granos tostados', price: 14, stock: 5, category: 'Café' },
  { sku: 'A', name: 'Ácido cítrico', price: 8, stock: 1, category: 'Ingredientes' },
];

test('matches all search words across product name and category without accents', () => {
  assert.deepEqual(selectProducts(products, { query: '  CAFÉ   granos  ' }), [products[2]]);
  assert.deepEqual(selectProducts(products, { query: 'limon' }), [products[1]]);
  assert.deepEqual(selectProducts(products, { query: 'granos manual' }), []);
});

test('suggests a full product name for a clear one-character typo', () => {
  const cases = [
    ['pistahco', 'Pistacho natural pelado'],
    ['almndra non-pareil', 'Almendra Non Pareil'],
    ['cranola golden', 'Granola Golden'],
    ['dátilees', 'Dátiles'],
  ];

  for (const [query, expected] of cases) {
    assert.equal(suggestSearch(demoProducts, query), expected, query);
  }
});

test('omits suggestions for short, numeric, exact, unrelated or ambiguous searches', () => {
  const queries = ['', 'pit', '500 g', 'G05', 'G06', 'caju', 'pista', 'miel', 'cranola', 'cranola golde'];

  for (const query of queries) {
    assert.equal(suggestSearch(demoProducts, query), null, query);
  }
});

test('sorts by price per kilogram with stable ties', () => {
  const packages = [
    { sku: 'A', unit: '500 g', price: 8 },
    { sku: 'B', unit: '1 kg', price: 16 },
    { sku: 'C', unit: '50 g', price: 5 },
    { sku: 'D', unit: 'Granel · 1 kg', price: 7 },
  ];

  assert.deepEqual(
    selectProducts(packages, { sort: 'per-kg' }).map(({ sku }) => sku),
    ['D', 'A', 'B', 'C'],
  );
  assert.deepEqual(
    packages.map(({ sku }) => sku),
    ['A', 'B', 'C', 'D'],
  );
});

test('combines category and availability filters', () => {
  assert.deepEqual(selectProducts(products, { category: 'Café', available: true }), [
    products[0],
    products[2],
  ]);
  assert.deepEqual(selectProducts(products, { category: 'café' }), []);
  assert.deepEqual(selectProducts(products, { available: true }), [products[0], products[2], products[3]]);
});

test('sorts filtered products and keeps the original product order intact', () => {
  assert.deepEqual(selectProducts(products, { sort: 'price-asc' }), [
    products[1],
    products[3],
    products[2],
    products[0],
  ]);
  assert.deepEqual(selectProducts(products, { sort: 'price-desc' }), [
    products[0],
    products[2],
    products[1],
    products[3],
  ]);
  assert.deepEqual(selectProducts(products, { sort: 'name', available: true }), [
    products[3],
    products[2],
    products[0],
  ]);
  assert.deepEqual(
    selectProducts(products).map(({ sku }) => sku),
    ['M', 'Z', 'G', 'A'],
  );
});
