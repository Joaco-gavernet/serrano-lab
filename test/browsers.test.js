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
