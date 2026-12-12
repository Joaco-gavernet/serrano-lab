import test from 'node:test';
import assert from 'node:assert/strict';
import { sweep } from '../traces/pack-checks.js';
import expected from '../traces/pack-checks.json' with { type: 'json' };

test('every Golden exchange agrees with the server across price, stock and shipping boundaries', () => {
  const rows = sweep();
  assert.deepEqual(rows, expected);
  for (const r of rows.filter((r) => r.delivery === 'ship')) {
    assert(r.withheld > 0 && r.partial > 0 && r.extras > 0);
  }
});
