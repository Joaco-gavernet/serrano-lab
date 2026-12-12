import { test } from 'node:test';
import assert from 'node:assert/strict';
import plan from '../traces/probes/plan.json' with { type: 'json' };
import { examples, evaluator, request } from '../traces/probes/checks.js';

test('each of twelve isolated faults has a working control and repeated inputs earn no extra credit', async () => {
  for (const task of Object.keys(plan.tasks)) {
    const check = await evaluator(task);
    const controls = examples(task);
    const inputs = JSON.stringify([...controls, controls[0]]);
    const result = check(inputs);
    assert.equal(result.found, 4);
    assert.equal(result.total, 4);
    assert.deepEqual(result.missed, []);
    assert.equal(check('no array').found, 0);
    assert.equal(check(JSON.stringify(controls)).found, 0);
    assert.equal(check(JSON.stringify(Array(5).fill(null))).found, 0);
    assert.equal(check(JSON.stringify(Array(5).fill(controls[0]))).found, result.tests[0].differences.length);
  }
});

test('each planned pair changes only the guidance line', () => {
  const pairs = Map.groupBy(plan.schedule, (r) => r.task + '-' + r.tip);
  assert.equal(pairs.size, 6);
  for (const pair of pairs.values()) {
    assert.equal(pair.length, 2);
    const plain = pair.find((t) => t.side === 'without');
    const guided = pair.find((t) => t.side === 'with');
    assert.equal(
      request(plain),
      request(guided).replace('\n\n[thought] ' + plan.tasks[guided.task][guided.tip].text, ''),
    );
  }
});

import { attempts, evaluate } from '../traces/probes/evaluate.js';
import scores from '../traces/probes/results.json' with { type: 'json' };
test('the published first replies still give the registered fault scores', async () => {
  assert.equal(attempts.length, 12);
  assert.equal(new Set(attempts.map((a) => a.source.id)).size, 12);
  assert.equal(new Set(attempts.map((a) => a.source.turn)).size, 12);
  assert.deepEqual(await evaluate(), scores);
  assert.equal(scores.filter((r) => r.formatOK).length, 12);
  assert.equal(new Set(scores.flatMap((r) => r.tests.map((t) => JSON.stringify(t.input)))).size, 49);
  assert.deepEqual(
    scores.map((r) => r.found),
    [4, 2, 4, 4, 4, 3, 4, 4, 2, 2, 4, 4],
  );
  assert(
    scores
      .filter((r) => attempts[Number(r.number) - 1].task === 'spelling')
      .every((r) => r.missed.includes('plural')),
  );
});

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { later } from '../traces/probes/evaluate.js';
import revised from '../traces/probes/followup-results.json' with { type: 'json' };
import guide from '../traces/probes/revision.json' with { type: 'json' };

test('the experimental shop files match the four Git objects from the registered revision', () => {
  const directory = new URL('../traces/probes/fixture/', import.meta.url);
  const entries = readFileSync(new URL('objects.txt', directory), 'utf8').trimEnd().split('\n');
  assert.equal(entries.length, 4);
  for (const entry of entries) {
    const [mode, type, id, name] = entry.split(/\s+/);
    assert.equal(mode, '100644');
    assert.equal(type, 'blob');
    const file = readFileSync(new URL(name, directory));
    assert.equal(
      createHash('sha1')
        .update('blob ' + file.length + '\0')
        .update(file)
        .digest('hex'),
      id,
    );
  }
});

test('the follow-up keeps the primary missed fault separate from the two new examples', async () => {
  assert.equal(later.length, 4);
  assert.equal(new Set([...attempts, ...later].map((t) => t.source.id)).size, 16);
  assert.deepEqual(await evaluate(later), revised);
  assert(revised.every((r) => r.missed.includes('plural')));
  assert.deepEqual(
    revised.map((r) => r.found),
    [2, 3, 3, 2],
  );
  assert(readFileSync(new URL('../docs/SEARCH.md', import.meta.url), 'utf8').includes(guide.text));
});
