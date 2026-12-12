import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attempts, evaluate } from '../traces/pilot/evaluate.js';
import results from '../traces/pilot/results.json' with { type: 'json' };
import { comparisons } from '../traces/scenarios.js';
test('each trial pair has two separate first answers and one recorded Thought insight', () => {
  assert.equal(attempts.length, 12);
  assert.equal(new Set(attempts.map((a) => a.source.id)).size, 12);
  assert.equal(new Set(attempts.map((a) => a.source.turn)).size, 12);
  for (const pair of Map.groupBy(attempts, (a) => a.task + '-' + a.run).values()) {
    assert.equal(pair.length, 2);
    assert.deepEqual(new Set(pair.map((a) => a.side)), new Set(['with', 'without']));
    const [a, b] = pair;
    assert.equal(a.prompt.prompt, b.prompt.prompt);
    assert.equal(a.prompt.guidance, comparisons.find((c) => c[0] === a.prompt.source)[3]);
    assert(a.prompt.insight && a.source.durationMs > 0 && b.source.durationMs > 0);
    assert(a.wave < b.wave);
  }
});
test('the fixed checks reproduce the complete pilot score, including ties', async () => {
  const scores = await evaluate();
  assert.deepEqual(scores, results);
  assert.equal(
    scores.reduce((n, row) => n + row.total, 0),
    144,
  );
});
