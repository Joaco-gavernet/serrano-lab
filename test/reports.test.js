import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { turns, thoughtEvents, digest } from '../traces/records.js';
import { reviewPage } from '../traces/review.js';
import {
  destinations,
  browserIndex,
  caseIndex,
  guidanceExample,
  missedFault,
  turnDataset,
  sessionDataset,
} from '../traces/case-index.js';
import delivery from '../traces/raindrop.json' with { type: 'json' };
import { project } from '../traces/scenarios.js';
import verified from '../traces/verified.json' with { type: 'json' };

const rows = turns.slice(0, verified.turns).map((t) => t.record);
const byId = new Map(rows.map((r) => [r.id, r]));
const bySession = Map.groupBy(rows, (r) => r.session);
const read = (name) => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const sessionRows = read('TRACES.md')
  .trimEnd()
  .split('\n')
  .filter((l) => l.startsWith('| ['));
const links = new Map();

test('published indexes map every session to the correct features and each verified turn stays unchanged', () => {
  const published = turns.slice(0, verified.turns);
  assert.equal(digest(published.map((t) => t.sha).join('\n')), verified.fingerprint);
  assert.equal(thoughtEvents(published).length, verified.thoughtEvents);
  assert.equal(sessionRows.length, verified.sessions);
  for (const line of sessionRows) {
    assert.equal(line.split('|').length, 7);
    const first = rows.find((r) => r.name === line.slice(3).split(' · ')[0]);
    assert(first);
    const members = bySession.get(first.session);
    assert.equal(first, members[0]);
    const targets = [...line.matchAll(/~pr-(\d+)\)/g)];
    assert.deepEqual(
      targets.map((t) => Number(t[1])),
      [...new Set(members.map((r) => r.pr))],
    );
    const ids = [...line.matchAll(/criteria\/traces\/([a-f0-9-]{36})\)/g)];
    assert.equal(ids.length, 1);
    links.set(first.session, ids[0][1]);
    const urls = destinations(first, links);
    assert(line.includes(urls.datasetOnly ? sessionDataset + ' "Row ' + first.session + '"' : urls.raindrop));
    for (const r of members) {
      const urls = destinations(r, links);
      assert(line.includes(urls.thought));
      assert(line.includes(urls.feature));
    }
  }
  assert.equal(links.size, bySession.size);
  assert.equal(new Set(links.values()).size, bySession.size);
  assert.equal(new Set(rows.map((r) => r.pr + ' ' + r.session)).size, verified.featureSessions);
  assert.equal(browserIndex(rows, links), read('BROWSERS.md'));
  assert.equal(caseIndex(rows, links), read('CASES.md'));
});

test('the report keeps each browser run, both sides of the pilot, and the outcome of the later feature', () => {
  const local = new Map(rows.map((r) => [r.session, 'sample-' + r.session]));
  const page = reviewPage(turns.slice(0, verified.turns), local, verified);
  const { records, path, spelling, totals } = JSON.parse(
    page.match(/<script id="data" type="application\/json">([\s\S]*?)<\/script>/)[1],
  );
  assert.deepEqual(totals, verified);
  assert.equal(records.length, verified.turns);
  assert.equal(project, delivery.project);
  assert.equal(verified.datasetTurns, records.length);
  assert.equal(verified.datasetSessions, bySession.size);
  assert.equal(verified.datasetOnly, delivery.datasetOnly.length);
  assert.deepEqual(
    records.filter((r) => r.urls.datasetOnly).map((r) => r.id),
    delivery.datasetOnly,
  );
  const native = records.filter((r) => !r.urls.datasetOnly);
  assert.equal(native.length, verified.raindropEvents);
  assert.equal(new Set(native.map((r) => r.session)).size, verified.raindropEventSessions);
  assert.equal(
    native.reduce((n, r) => n + r.tools.length, 0),
    verified.raindropEventCalls,
  );
  assert.equal(
    native.reduce((n, r) => n + r.failed, 0),
    verified.raindropEventErrors,
  );
  for (const { urls, sha, ...r } of records) {
    assert.equal(sha, digest(JSON.stringify(r)));
    if (urls.datasetOnly) assert.equal(urls.raindrop, turnDataset);
    else assert.equal(new URL(urls.raindrop).searchParams.get('event'), r.id);
    assert.equal(new URL(urls.raindrop).searchParams.get('project'), 'serrano-lab');
    assert.equal(new URL(urls.thought).pathname, '/criteria/traces/sample-' + r.session);
    assert.equal(new URL(urls.feature).pathname, '/criteria/features/Joaco-gavernet~serrano-lab~pr-' + r.pr);
    assert(urls.github.endsWith('/pull/' + r.pr));
  }
  const [broken, fixed, plain, tip, applied, quote, receipt] = path.map(([id]) => byId.get(id));
  assert.deepEqual(
    path,
    guidanceExample(rows).map(([step, r]) => [r.id, step]),
  );
  assert(!broken.replay.passed && fixed.replay.passed);
  assert.equal(plain.input, tip.input);
  assert.equal(plain.replay.run, tip.replay.run);
  assert(!plain.advice && tip.advice);
  assert.equal(tip.replay.insight, applied.insight);
  assert.equal(quote.origin, 'price-check');
  assert.equal(receipt.status, 'verified');
  assert.equal(applied.pr, receipt.pr);
  assert.deepEqual(
    spelling,
    missedFault(rows).map(([step, r]) => [r.id, step]),
  );
  const follow = spelling.map(([id]) => byId.get(id));
  assert.equal(new Set(follow).size, 19);
  assert.equal(follow[0].failureScope, 'product');
  assert.equal(follow[3].failureScope, 'coverage');
  assert.equal(follow[5].replay.insight, follow[6].replay.insight);
  assert.equal(follow[7].sourceTurn, follow[5].id);
  assert.equal(follow[8].failureScope, 'product');
  assert.match(follow[8].output, /77 of 93/);
  assert.equal(follow[11].sourceTurn, follow[6].id);
  assert.equal(follow[14].engine, 'firefox');
  assert.equal(follow[15].failureScope, 'test');
  assert.equal(follow[18].status, 'verified');
  assert.equal(follow[18].tools.length, 3);
});
