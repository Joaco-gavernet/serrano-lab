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
