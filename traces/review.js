import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { turns, thoughtEvents, digest } from './records.js';
import { destinations, guidanceExample, missedFault, turnDataset, sessionDataset } from './case-index.js';

// The only live data in the page are verified links. Exported service
// metadata and credentials do not belong in the offline report.
export function reviewPage(turns, links, totals) {
  const records = turns.map(({ record, sha }) => ({ ...record, sha, urls: destinations(record, links) }));
  const path = guidanceExample(records).map(([step, r]) => [r.id, step]);
  const spelling = missedFault(records).map(([step, r]) => [r.id, step]);
  const payload = JSON.stringify({ records, path, spelling, totals, turnDataset, sessionDataset }).replaceAll(
    '<',
    '\\u003c',
  );
  const template = readFileSync(new URL('review.html', import.meta.url), 'utf8');
  return template.replace('__REVIEW_DATA__', () => payload);
}

export function saveReview(links, totals, events) {
  assert.equal(totals.dataset, turns[0].record.dataset);
  assert.equal(totals.turns, turns.length);
  assert.equal(totals.datasetTurns, turns.length);
  assert.equal(totals.raindropEvents + totals.datasetOnly, totals.turns);
  assert.equal(totals.datasetSessions, totals.sessions);
  assert.equal(totals.fingerprint, digest(turns.map((t) => t.sha).join('\n')));
  assert.equal(events.length, totals.thoughtEvents);
  assert.equal(links.size, totals.sessions);
  assert.equal(new Set(links.values()).size, totals.sessions);
  for (const { record } of turns) assert(links.has(record.session));
  mkdirSync('reports', { recursive: true });
  writeFileSync('reports/serrano-review.html', reviewPage(turns, links, totals));
  writeFileSync('reports/' + totals.dataset + '.jsonl', turns.map((t) => t.json + '\n').join(''));
  writeFileSync(
    'reports/' + totals.dataset + '-logs.jsonl',
    events.map((e) => JSON.stringify(e) + '\n').join(''),
  );
}

if (import.meta.main) {
  // Rebuild from a verified checkout. Only the internal IDs of the stored sessions
  // come from the index. Link destinations are always built by destinations().
  const totals = JSON.parse(readFileSync('traces/verified.json', 'utf8'));
  const sessions = new Map(turns.map((t) => [t.record.name, t.record.session]));
  const links = new Map();
  for (const line of readFileSync('TRACES.md', 'utf8').split('\n')) {
    if (!line.startsWith('| [')) continue;
    const name = line.slice(3).split(' · ')[0];
    const uuid = line.match(/criteria\/traces\/([a-f0-9-]{36})\)/)[1];
    assert(sessions.has(name));
    links.set(sessions.get(name), uuid);
  }
  saveReview(links, totals, thoughtEvents());
  console.log('Rebuilt reports/serrano-review.html and both JSONL files from the verified sample.');
}
