import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const cases = [
  {
    task: 'shipping',
    file: 'lib/checkout.js',
    testFile: 'test/checkout.test.js',
    test: 'ships free at exactly 50,000 pesos after the discount',
    source: 'discountedSubtotal < FREE_SHIPPING_SUBTOTAL',
    mutant: 'discountedSubtotal <= FREE_SHIPPING_SUBTOTAL',
    diagnostic: /3500 !== 0/,
    failure: 'Expected free shipping, but shipping cost 3,500 pesos.',
  },
  {
    task: 'search',
    file: 'public/catalog.js',
    testFile: 'test/catalog.test.js',
    test: 'matches all search words across product name and category without accents',
    source: String.raw`.replace(/\p{M}/gu, '')`,
    mutant: '',
    diagnostic: /Zumo de limón/,
    failure: 'Expected Zumo de limón for limon, but found no products.',
  },
  {
    task: 'retry',
    file: 'lib/orders.js',
    testFile: 'test/orders.test.js',
    test: 'success and replay persist across restart without charging stock twice',
    source: 'if (previous) {',
    mutant: 'if (false && previous) {',
    diagnostic: /OUT_OF_STOCK/,
    failure: 'A repeated order raised OUT_OF_STOCK instead of returning its saved receipt.',
  },
  {
    task: 'line-order',
    file: 'lib/orders.js',
    testFile: 'test/orders.test.js',
    test: 'reordered cart replays after restart and changed order details conflict',
    source: 'const payload = orderPayload(body);',
    mutant: 'const payload = JSON.stringify(canonical(body));',
    diagnostic: /IDEMPOTENCY_CONFLICT/,
    failure: 'A retry with the same lines in reverse order conflicted with the stored order.',
  },
  {
    task: 'unit-price',
    file: 'public/catalog.js',
    testFile: 'test/products.test.js',
    test: 'calculates package prices per kilogram',
    source: 'return product.price / kilograms;',
    mutant: 'return product.price;',
    diagnostic: /5300 !== 10600/,
    failure: 'The 500 g pack displayed 5,300 pesos per kg instead of 10,600.',
  },
  {
    task: 'import-stock',
    file: 'public/quick-order.js',
    testFile: 'test/quick-order.test.js',
    test: 'rejects a duplicate that exceeds stock when added to the existing cart',
    source: 'product.stock - inCart - added',
    mutant: 'product.stock - added',
    diagnostic: /quantity: 4/,
    failure: 'The list added four packs to a cart that already held 15 of the 18 available.',
  },
  {
    task: 'cart-identity',
    file: 'public/cart-state.js',
    testFile: 'test/cart-state.test.js',
    test: 'the same products always have the same checkout order',
    source: '.sort()',
    mutant: '',
    diagnostic: /sku: 'C'/,
    failure: 'The same products in different click orders produced different checkout requests.',
  },
  {
    task: 'quote-change',
    file: 'lib/orders.js',
    testFile: 'test/orders.test.js',
    test: 'rejects stale and malformed totals without stock loss and records delivery',
    source: 'if (body.expectedTotal !== result.total) {',
    mutant: 'if (false) {',
    diagnostic: /Missing expected exception/,
    failure:
      'The order was accepted even though the buyer had confirmed 199 pesos and the fresh quote was 200.',
  },
  {
    task: 'typo-search',
    file: 'public/catalog.js',
    testFile: 'test/catalog.test.js',
    test: 'suggests a full product name for a clear one-character typo',
    source: 'left[first] === right[first + 1] &&',
    mutant: 'false &&',
    diagnostic: /pistahco/,
    failure: 'The transposed letters in pistahco prevented a suggestion for Pistacho natural pelado.',
  },
  {
    task: 'net-saving',
    file: 'public/terms.js',
    testFile: 'test/terms.test.js',
    test: 'does not suggest a shipping pack when the final price stays the same or rises',
    source: 'if (saving <= 0) continue;',
    mutant: 'if (saving < 0) continue;',
    diagnostic: /saving: 0/,
    failure:
      'A pack costing exactly the delivery fee appeared as a saving, although the bill stayed the same.',
  },
  {
    task: 'delivery-receipt',
    file: 'lib/orders.js',
    testFile: 'test/orders.test.js',
    test: 'rejects stale and malformed totals without stock loss and records delivery',
    source: '...result, delivery: body.delivery',
    mutant: "...result, delivery: 'pickup'",
    diagnostic: /pickup/,
    failure: 'A delivery receipt showed pickup even though the buyer chose shipping.',
  },
];

function runTest(directory, args, { task, test, diagnostic }, mutated) {
  const result = spawnSync(process.execPath, args, {
    cwd: directory,
    encoding: 'utf8',
  });
  const output = result.stdout ?? '';
  const passed = Number(output.match(/^# pass (\d+)$/m)?.[1]);
  const failed = Number(output.match(/^# fail (\d+)$/m)?.[1]);
  const expectedLine = mutated ? `not ok 1 - ${test}` : `ok 1 - ${test}`;

  assert.equal(result.status, mutated ? 1 : 0, `${task}: unexpected test exit status`);
  assert.ok(output.split('\n').includes(expectedLine), `${task}: missing expected test result`);
  assert.deepEqual({ passed, failed }, mutated ? { passed: 0, failed: 1 } : { passed: 1, failed: 0 });
  if (mutated) assert.ok(diagnostic.test(output), `${task}: missing expected failure evidence`);
  return { passed, failed };
}

function runCase(regression) {
  const { task, file, testFile, test, source, mutant, failure } = regression;
  const directory = mkdtempSync(join(tmpdir(), 'serrano-regression-'));
  try {
    for (const entry of [
      'package.json',
      'public/terms.js',
      'lib/checkout.js',
      'lib/products.js',
      file,
      testFile,
    ]) {
      cpSync(join(root, entry), join(directory, entry));
    }
    const target = join(directory, file);
    const clean = readFileSync(target, 'utf8');
    assert.equal(clean.split(source).length, 2, `${task}: expected one mutation location`);
    const pattern = `^${test}$`;
    const args = ['--test', '--test-reporter=tap', '--test-name-pattern', pattern, testFile];

    writeFileSync(target, clean.replace(source, mutant));
    const before = runTest(directory, args, regression, true);
    writeFileSync(target, clean);
    const after = runTest(directory, args, regression, false);

    const command = `node --test --test-reporter=tap --test-name-pattern '${pattern}' ${testFile}`;
    return { task, file, command, test, failure, before, after };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

console.log(JSON.stringify(cases.map(runCase), null, 2));
