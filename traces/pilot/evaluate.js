import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { checks, entry } from './checks.js';
import tasks from './tasks.json' with { type: 'json' };
import sessions from './sessions.json' with { type: 'json' };
import schedule from './schedule.json' with { type: 'json' };

const hash = (text) => createHash('sha256').update(text).digest('hex');
export const instruction =
  'Return only the JavaScript source. No Markdown, explanation, tools or file access.';
export const attempts = schedule.map(({ task, run, side, wave }, i) => {
  const number = String(i + 1).padStart(2, '0');
  const prompt = tasks.find((t) => t.task === task);
  const source = sessions[number];
  const suffix = side === 'with' ? '\n\n[thought] ' + prompt.guidance : '';
  assert.equal(hash(prompt.prompt + suffix + '\n\n' + instruction), source.requestHash);
  const path = 'answers/' + number + '.js';
  const answer = readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\n$/, '');
  assert.equal(hash(answer), source.answerHash);
  return { task, run, side, wave, number, path, answer, prompt, source };
});

export async function evaluate() {
  const scores = [];
  for (const { task, number, path } of attempts) {
    const candidate = (await import('./' + path))[entry[task]];
    const failed = [];
    for (const [name, args, expected] of checks[task]) {
      const input = structuredClone(args);
      try {
        const value = candidate(...input);
        if (value !== expected || !isDeepStrictEqual(input, args)) failed.push(name);
      } catch {
        failed.push(name);
      }
    }
    const total = checks[task].length;
    scores.push({ number, passed: total - failed.length, total, failed });
  }
  return scores;
}
if (import.meta.main) console.log(JSON.stringify(await evaluate(), null, 2));
