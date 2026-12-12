import { test } from 'node:test';
import assert from 'node:assert/strict';
import runs from '../traces/wholesale.json' with { type: 'json' };
import first from '../traces/engines.json' with { type: 'json' };

const sequence = (row) => row.requests.map(({ route, status, code }) => ({ route, status, code }));
const suite = Map.groupBy(runs, (r) => r.title);
test('all 72 browser paths have matching request results on the three engines', () => {
  assert.equal(suite.size, 72);
  assert.equal(runs.length, 216);
  for (const [title, rows] of suite) {
    assert.deepEqual(
      rows.map((r) => r.engine),
      ['chromium', 'webkit', 'firefox'],
      title,
    );
    for (const row of rows) {
      assert.equal(row.status, 'passed');
      assert.equal(row.file, rows[0].file);
      assert.equal(row.assertions, rows[0].assertions);
      assert.deepEqual(sequence(row), sequence(rows[0]), title);
    }
  }
  for (const group of Map.groupBy(runs, (r) => r.engine).values()) {
    assert.equal(group.flatMap((r) => r.requests).length, 148);
    assert.equal(
      group.reduce((sum, r) => sum + r.assertions, 0),
      595,
    );
  }
});
test('the earlier 59 tests still pass and each of the 13 new paths has its own title', () => {
  for (const row of first) {
    const current = suite.get(row.title).find((r) => r.engine === row.engine);
    assert.equal(current.status, row.status);
    assert.deepEqual(sequence(current), sequence(row), row.title);
  }
  assert.equal(suite.size - new Set(first.map((r) => r.title)).size, 13);
});
