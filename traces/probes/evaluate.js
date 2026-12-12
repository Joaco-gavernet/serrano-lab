import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import plan from './plan.json' with { type: 'json' };
import revision from './revision.json' with { type: 'json' };
import followup from './followup.json' with { type: 'json' };
import sessions from './sessions.json' with { type: 'json' };
import { evaluator, request } from './checks.js';

const hash = (text) => createHash('sha256').update(text).digest('hex');
function capture(schedule, sourceRows, offset) {
  return schedule.map((item, i) => {
    const number = String(i + 1 + offset).padStart(2, '0');
    const source = sourceRows[number];
    const file = 'answers/' + number + '.json';
    const reply = readFileSync(new URL(file, import.meta.url), 'utf8').replace(/\n$/, '');
    assert.equal(source.requestHash, hash(request(item)));
    assert.equal(source.answerHash, hash(reply));
    return { ...item, number, source, file, reply };
  });
}
export const attempts = capture(plan.schedule, sessions, 0);
export const later = capture(revision.schedule, followup.sessions, attempts.length);

export async function evaluate(group = attempts) {
  const results = [];
  for (const attempt of group) {
    const { task, number, reply } = attempt;
    const check = await evaluator(task);
    results.push({ number, ...check(reply) });
  }
  return results;
}
if (import.meta.main)
  console.log(
    JSON.stringify(await evaluate(process.argv.includes('--follow-up') ? later : attempts), null, 2),
  );
