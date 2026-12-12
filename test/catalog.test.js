import assert from 'node:assert/strict';
import test from 'node:test';
import { products as demoProducts } from '../lib/products.js';
import { selectProducts, searchRecovery } from '../public/catalog.js';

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

test('matches equivalent Spanish weights against the actual package size', () => {
  const cases = [
    ['granola 0,5 kg', ['GPO', 'G05']],
    ['golden 1/2 kg', ['G05']],
    ['medio kilo', ['GPO', 'G05']],
    ['pistacho x kilo', ['PIS']],
    ['golden 1000 g', ['G10']],
    ['barra 50 gr', ['BPO']],
    ['nueces por kilo', ['NXL', 'NEL']],
    ['golden 1 kg 1000 g', ['G10']],
    ['50 g', ['BPO']],
    ['granola x 500 gr', ['GPO', 'G05']],
    ['nueces x kg', ['NXL', 'NEL']],
    ['golden medio kg', ['G05']],
    ['golden ½ kg', ['G05']],
    ['500 gramos', ['GPO', 'G05']],
    ['barra x50g', ['BPO']],
    ['golden x1kg', ['G10']],
    ['G05 500 g', ['G05']],
    ['nuez 1 k', ['NXL', 'NEL']],
    ['BPO 50 g', ['BPO']],
    ['barras', ['BPO']],
    ['granola power', ['GPO']],
    ['granolas y barras', ['GPO', 'G05', 'BPO', 'G10']],
  ];

  for (const [query, expected] of cases) {
    assert.deepEqual(
      selectProducts(demoProducts, { query }).map(({ sku }) => sku),
      expected,
      query,
    );
  }
});

test('rejects unsupported and conflicting weights without relaxing other filters', () => {
  for (const query of [
    'golden 750 g',
    'golden 1/0 kg',
    'golden 500 g 1 kg',
    'golden 50 g',
    'G10 500g',
    'G05 1 kilo',
    'barra 0,5kg',
    'x -1kg',
    '500 kg',
    '5000 g',
  ]) {
    assert.deepEqual(selectProducts(demoProducts, { query }), [], query);
  }

  assert.deepEqual(selectProducts(demoProducts, { query: 'golden 1/2 kg', category: 'Desecados' }), []);
  assert.deepEqual(
    selectProducts(demoProducts, { query: 'almendra con daño por kilo', available: true }),
    [],
  );
  assert.deepEqual(
    selectProducts(demoProducts, { query: 'g05' }).map(({ sku }) => sku),
    ['G05'],
  );
});

test('suggests a full product name for a clear one-character typo', () => {
  const cases = [
    ['pistahco', 'Pistacho natural pelado'],
    ['almndra non-pareil', 'Almendra Non Pareil'],
    ['cranola golden', 'Granola Golden'],
    ['dátilees', 'Dátiles'],
  ];

  for (const [query, expected] of cases) {
    assert.equal(searchRecovery(demoProducts, query).correction, expected, query);
  }
});

test('omits suggestions for short, numeric, exact, unrelated or ambiguous searches', () => {
  const queries = ['', 'pit', '500 g', 'G05', 'G06', 'caju', 'pista', 'miel', 'cranola', 'cranola golde'];

  for (const query of queries) {
    assert.equal(searchRecovery(demoProducts, query).correction, null, query);
  }
});

test('suggests a unique typo correction with the requested package weight', () => {
  const cases = [
    ['cranola golden ½ kg', 'Granola Golden 500 g'],
    ['pistahco x kilo', 'Pistacho natural pelado 1 kg'],
    ['barra powre 50 gramos', 'Barra Power 50 g'],
    ['cranola 1 kg', 'Granola Golden 1 kg'],
    ['cranola 500 g', null],
    ['cranola golden 750 g', null],
    ['cranola golden 50 g', null],
    ['cranola golden 1/0 kg', null],
    ['cranola golden 500 g 1 kg', null],
    ['cranola golden 500 g 13', null],
    ['granola golden 500 g', null],
    ['G06 500 g', null],
  ];

  for (const [query, expected] of cases) {
    assert.equal(searchRecovery(demoProducts, query).correction, expected, query);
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

test('adjacent letter swaps in long catalog words keep the original pack in all 24 listings', () => {
  const missed = [];
  let cases = 0;
  for (const product of demoProducts) {
    const { name, sku } = product;
    const pack = product.unit.split(' · ').at(-1);
    for (const { index, 0: word } of name.matchAll(/[\p{L}]{4,}/gu)) {
      for (let offset = 0; offset < word.length - 1; offset++) {
        const i = index + offset;
        if (name[i] === name[i + 1]) continue;
        const query = name.slice(0, i) + name[i + 1] + name[i] + name.slice(i + 2) + ' ' + pack;
        const corrected = searchRecovery(demoProducts, query).correction;
        const matches = selectProducts(demoProducts, { query: corrected ?? query });
        if (matches.length !== 1 || matches[0].sku !== sku) missed.push(query);
        cases++;
      }
    }
  }
  assert.equal(cases, 269);
  assert.deepEqual(missed, []);
});

test('two independent guided examples recover only the requested Golden kilo', () => {
  for (const query of ['granloas golden 1 kg', 'granoals golden 1 kg']) {
    assert.deepEqual(selectProducts(demoProducts, { query }), []);
    assert.equal(searchRecovery(demoProducts, query).correction, 'Granola Golden 1 kg', query);
  }
  for (const query of [
    'pwoer',
    'Granloa 500 g',
    'granloas 500 g',
    'granloas golden 50 g',
    'granloas goldenn 1 kg',
    'granoals golden 500 g 1 kg',
    'granloas G10',
    'granoals golden 0 g',
  ]) {
    assert.equal(searchRecovery(demoProducts, query).correction, null, query);
  }
  assert.equal(searchRecovery(demoProducts, 'pwoer 50 g').correction, 'Barra Power 50 g');
});

test('one swap in each supported plural or cashew alias preserves the requested listing', () => {
  const variants = {
    Pistacho: ['pistachos'],
    Almendra: ['almendras'],
    Nuez: ['nueces'],
    Granola: ['granolas'],
    Barra: ['barras'],
    Castañas: ['castanas'],
    cajú: ['cashew', 'cashews'],
  };
  const missed = [];
  let cases = 0;
  for (const { sku, name, unit } of demoProducts) {
    for (const [word, aliases] of Object.entries(variants)) {
      if (!name.split(' ').includes(word)) continue;
      for (const alias of aliases) {
        const search = (spelling) => name.replace(word, spelling) + ' ' + unit.split(' · ').at(-1);
        assert.deepEqual(
          selectProducts(demoProducts, { query: search(alias) }).map((p) => p.sku),
          [sku],
        );
        for (let i = 0; i < alias.length - 1; i++) {
          if (alias[i] === alias[i + 1]) continue;
          const query = search(alias.slice(0, i) + alias[i + 1] + alias[i] + alias.slice(i + 2));
          const corrected = searchRecovery(demoProducts, query).correction;
          const matches = selectProducts(demoProducts, { query: corrected ?? query });
          if (matches.length !== 1 || matches[0].sku !== sku) missed.push(query);
          cases++;
        }
      }
    }
  }
  assert.equal(cases, 93);
  assert.deepEqual(missed, [], missed.length + ' missed out of ' + cases);
});

test('ambiguous spellings list each eligible pack without picking a product', () => {
  for (const [query, skus] of [
    ['pwoer', ['GPO', 'BPO']],
    ['granloas 500 g', ['GPO', 'G05']],
    ['granloa', ['GPO', 'G05', 'G10']],
    ['almndra', ['ANP', 'AGU', 'ACA', 'ADA']],
    ['pwoer 1 kg', []],
    ['granloas 750g', []],
    ['pwoer 50g 500g', []],
    ['P19', []],
    ['gpo', []],
    ['power', []],
  ]) {
    const { correction, choices } = searchRecovery(demoProducts, query);
    assert.equal(correction, null, query);
    assert.deepEqual(
      choices.map((p) => p.sku),
      skus,
      query,
    );
  }
});
