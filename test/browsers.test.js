import { test } from 'node:test';
import assert from 'node:assert/strict';
import corrections from '../traces/corrections.json' with { type: 'json' };
import wholesale from '../traces/wholesale.json' with { type: 'json' };
import checkout from '../traces/engines.json' with { type: 'json' };
import choices from '../traces/choices.json' with { type: 'json' };
import focus from '../traces/focus.json' with { type: 'json' };

const sequence = (row) => row.requests.map(({ route, status, code }) => ({ route, status, code }));
const discovery = corrections.filter((r) => focus.some((t) => t.file === r.file));
for (const [name, runs, previous, added, requests, assertions] of [
  ['Wholesale', wholesale, checkout, 13, 148, 595],
  ['Spelling', corrections, wholesale, 3, 149, 644],
  ['Plural search', focus, discovery, 1, 4, 111],
  ['Search choices', choices, focus, 3, 4, 165],
]) {
  const suite = Map.groupBy(runs, (r) => r.title);
  test(name + ' has the same outcomes across three browsers', () => {
    assert.equal(runs.length, suite.size * 3);
    for (const [title, group] of suite) {
      assert.deepEqual(
        group.map((r) => r.engine),
        ['chromium', 'webkit', 'firefox'],
        title,
      );
      for (const r of group) {
        assert.equal(r.status, 'passed');
        assert.equal(r.file, group[0].file);
        assert.equal(r.assertions, group[0].assertions);
        assert.deepEqual(sequence(r), sequence(group[0]), title);
      }
    }
    for (const group of Map.groupBy(runs, (r) => r.engine).values()) {
      assert.equal(group.flatMap((r) => r.requests).length, requests);
      assert.equal(
        group.reduce((n, r) => n + r.assertions, 0),
        assertions,
      );
    }
  });
  test(name + ' preserves earlier results and adds ' + added + ' distinct checks in each browser', () => {
    for (const r of previous) {
      const current = suite.get(r.title).find((t) => t.engine === r.engine);
      assert.equal(current.status, r.status);
      assert.deepEqual(sequence(current), sequence(r), r.title);
    }
    assert.equal(suite.size - new Set(previous.map((r) => r.title)).size, added);
  });
}

import { createHash } from 'node:crypto';
import reload from '../traces/reload.json' with { type: 'json' };
import history from '../traces/history.json' with { type: 'json' };
import release from '../traces/release.json' with { type: 'json' };
test('the complete release matches the saved status, assertions and API sequence for every browser check', () => {
  assert.deepEqual(
    release.map((r) => r.engine),
    ['chromium', 'webkit', 'firefox'],
  );
  for (const result of release) {
    const latest = new Map(
      [...corrections, ...choices, ...reload]
        .filter((t) => t.engine === result.engine)
        .map((t) => [t.title, t]),
    );
    const checks = [...latest.values()]
      .map((r) => [
        r.file,
        r.title,
        r.status,
        r.assertions,
        r.requests.map((q) => [q.route, q.status, q.code]),
      ])
      .sort((a, b) => (a[1] < b[1] ? -1 : 1));
    const signature = createHash('sha256').update(JSON.stringify(checks)).digest('hex');
    assert.equal(latest.size, 79);
    assert.deepEqual(result, {
      engine: result.engine,
      passed: 79,
      assertions: 723,
      requests: 150,
      expectedErrors: ['OUT_OF_STOCK', 'PAYMENT_DECLINED', 'PAYMENT_TIMEOUT', 'PRICE_CHANGED'],
      signature,
    });
  }
});

test('the Firefox history diagnostic preserves each observation and the stronger three-browser check', () => {
  assert.equal(history.order.length, 40);
  const misses = { immediate: 0, confirmed: 0 };
  history.order.forEach((id, i) => {
    const item = history.table[id];
    assert.equal(item.mode, i % 2 ? 'confirmed' : 'immediate');
    const same = item.urlBeforeReload === item.urlAfterReload;
    assert.equal(item.choices, Number(same));
    assert.equal(item.query, same ? 'granloas 500 g' : 'Granola Golden 500 g');
    assert.deepEqual(item.items, same ? [] : ['G05']);
    if (!same) misses[item.mode]++;
  });
  assert.deepEqual(misses, history.summary);
  assert.deepEqual(misses, { immediate: 1, confirmed: 0 });
  assert.deepEqual(
    reload.map((t) => t.engine),
    ['chromium', 'webkit', 'firefox'],
  );
  for (const after of reload) {
    const before = choices.find((t) => t.title === after.title && t.engine === after.engine);
    assert.equal(after.status, 'passed');
    assert.equal(after.assertions, before.assertions + 3);
    assert.deepEqual(sequence(after), sequence(before));
  }
});
