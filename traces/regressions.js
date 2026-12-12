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
    for (const entry of ['package.json', 'public/terms.js', file, testFile]) {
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
