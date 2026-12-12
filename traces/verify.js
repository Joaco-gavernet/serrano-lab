// Compare the project-only Raindrop JSON export with actual Thought payloads.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { turns, thoughtEvents, installation, digest, tags } from './records.js';
import { dataset, project, repo, scenarios } from './scenarios.js';

import { browserIndex, caseIndex } from './case-index.js';
import { reviewPage } from './review.js';

const file = process.argv[2];
assert(file, 'Supply the JSON export from the Serrano Lab all-events view.');
const exported = JSON.parse(readFileSync(file, 'utf8'));
const query = `select json_build_object('seq',e.seq,'turn',e.turn_id,'subagent',e.subagent_id,
  'session',s.external_id,'internal',s.id,'agent',s.agent,'event',e.data,
  'parent',e.data->>'parent_session_id','call',e.call_id,'type',e.type,
  'branch',r.branch,'commit',r.commit,'repo',r.repo,'at',floor(extract(epoch from e.captured_at)*1000))
  from events e join sessions s on e.session_id=s.id
  left join session_refs r on e.installation_id=r.installation_id and e.seq=r.seq
  where e.installation_id='${installation.id}' order by e.seq;`;
const live = execFileSync(
  'ssh',
  [
    '-T',
    'server-83',
    'docker exec -i thought-db-1 psql -X -v ON_ERROR_STOP=1 -U thought_reader -d thought -At',
  ],
  { input: query, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 },
)
  .trim()
  .split('\n')
  .map((s) => JSON.parse(s));
const events = thoughtEvents();
assert.equal(live.length, events.length);
const links = new Map();
const callsByChild = new Map(
  turns.flatMap(({ record: r }) =>
    r.tools.filter((t) => t.name === 'spawn_agent').map((t) => [t.child, t.callId]),
  ),
);
const nativeCalls = new Set();
for (const [n, e] of events.entries()) {
  const found = live[n];
  assert.equal(found.seq, e.seq);
  assert.equal(found.at, Date.parse(e.readAt));
  assert.equal(found.turn, e.turnId);
  assert.equal(found.session, e.sessionId);
  assert.equal(found.agent, e.agent);
  assert.equal(found.subagent, e.subagentId ?? null);
  assert.equal(found.parent, e.payload.parent_session_id);
  if (found.type === 'SubagentStart') assert.equal(found.call, callsByChild.get(found.subagent));
  const block = e.payload.message?.content?.[0];
  const expectedCall =
    e.payload.tool_use_id ??
    e.payload.payload?.call_id ??
    block?.tool_use_id ??
    (block?.type === 'tool_use' ? block.id : null);
  assert.equal(found.call, expectedCall);
  if (found.call) nativeCalls.add(found.call);
  assert.deepEqual(found.event, e.payload);
  for (const key of ['branch', 'commit', 'repo']) assert.equal(found[key], e.git?.[key] ?? null);
  assert(found.internal);
  if (links.has(found.session)) assert.equal(links.get(found.session), found.internal);
  links.set(found.session, found.internal);
}
assert.equal(new Set(links.values()).size, links.size);
assert.equal(links.size, new Set(turns.map((t) => t.record.session)).size);
// The ingestion service leaves sessions.parent_session_id empty. Reconstruct
// the links from immutable event metadata and the actual agent start hooks.
const roots = new Set(live.filter((e) => !e.parent).map((e) => e.session));
assert.equal(roots.size, 1);
const [lead] = roots;
const children = new Set(live.filter((e) => e.parent === lead).map((e) => e.session));
assert.equal(children.size, links.size - 1);
assert(!children.has(lead));
for (const type of ['SubagentStart', 'SubagentStop']) {
  const hooks = live.filter((e) => e.type === type);
  assert.equal(hooks.length, callsByChild.size);
  assert.deepEqual(new Set(hooks.map((e) => e.subagent)), new Set(callsByChild.keys()));
  assert(hooks.every((e) => e.session === lead && children.has(e.subagent)));
}
const rd = new Map(exported.map((e) => [e.event_id, e]));
assert.equal(rd.size, turns.length);
assert.equal(exported.length, rd.size);
assert.equal(new Set(exported.map((t) => t.trace_id)).size, rd.size);
assert.equal(new Set(exported.map((t) => t.database_event_id)).size, rd.size);
assert.deepEqual(new Set(exported.map((t) => t.convo_id)), new Set(links.keys()));
let wholeSecondProjections = 0;
let failures = 0,
  calls = 0;
for (const { record: r, sha, json } of turns) {
  const event = rd.get(r.id);
  assert(event, 'Missing event ' + r.id);
  const props = event.properties;
  assert.equal(props.dataset, dataset);
  // The JSON export flattens custom properties into strings, including integer counters.
  const exportedTags = {
    ...tags(r),
    sample_id: r.id,
    synthetic: true,
    feature: r.feature,
    pr: r.pr,
    origin: r.origin,
    session_name: r.name,
    repo: r.repo,
    branch: r.branch,
    effort: r.effort,
    duration_ms: r.durationMs,
    failed_tools: r.failed,
    status: r.status,
    ...(r.parent ? { parent_session_id: r.parent } : {}),
  };
  for (const [key, value] of Object.entries(exportedTags))
    assert.equal(props[key], String(value), 'Property ' + key + ' on ' + r.id);
  assert.equal(event.user_id, 'serrano-demo');
  assert.equal(event.span_name, 'serrano_turn');
  assert.deepEqual(new Set(event.tool_names), new Set(r.tools.map((op) => op.name)));
  for (const [i, op] of r.tools.entries()) assert.equal(props['tools.' + i], op.name);
  const expected = r.tools.filter((op) => op.error);
  assert.equal(event.errorSpans.length, expected.length);
  for (const op of expected) {
    const failed = event.errorSpans.find((span) => span.started_at === op.start);
    assert(failed, 'Missing error ' + op.callId);
    assert.equal(failed.status, 'ERROR');
    assert.equal(failed.span_name, op.name);
    assert.equal(failed.duration_ms, op.durationMs);
    assert.equal(failed.output_payload, op.output);
  }
  assert.equal(props.sample_sha256, sha);
  assert.equal(props.sample_record, json);
  assert.equal(digest(props.sample_record), sha);
  assert.equal(event.convo_id, r.session);
  // The Raindrop export projects the event time to whole seconds. The
  // canonical record above and Thought captured_at both preserve milliseconds.
  const timestamp = Date.parse(r.timestamp);
  assert.equal(JSON.parse(props.sample_record).timestamp, r.timestamp);
  assert.equal(event.event_timestamp_ms, Math.floor(timestamp / 1000) * 1000);
  assert.equal(event.trace_started_at_ms, event.event_timestamp_ms);
  if (timestamp !== event.event_timestamp_ms) wholeSecondProjections++;
  assert.equal(event.input, r.input);
  assert.equal(event.output, r.output);
  assert.equal(event.tool_call_count, r.tools.length);
  assert.equal(event.tool_error_count, r.failed);
  assert.equal(event.spans, r.tools.length);
  assert.equal(props['raindrop.app.commit_sha'], r.commit);
  failures += event.tool_error_count;
  calls += event.tool_call_count;
}
assert.equal(nativeCalls.size, calls);
const fingerprint = digest(turns.map((t) => t.sha).join('\n'));
const totals = {
  dataset,
  turns: rd.size,
  sessions: links.size,
  parentLinks: children.size,
  agentStarts: callsByChild.size,
  calls,
  failures,
  thoughtEvents: live.length,
  browserChecks: turns.filter((t) => t.record.origin === 'browser-check').length,
  features: new Set(turns.map((t) => t.record.pr)).size,
  featureSessions: new Set(turns.map((t) => t.record.pr + ' ' + t.record.session)).size,
  measuredResponses: turns.flatMap((t) => t.record.tools.filter((op) => op.name === 'shop_request')).length,
  wholeSecondProjections,
  fingerprint,
};
console.log(totals);
if (process.argv.includes('--report')) {
  const raindrop = 'https://app.raindrop.ai/events?org=6edf683c&project=' + project;
  const criteria = 'http://127.0.0.1:4183/criteria/#/features/' + repo.replace('/', '~') + '~pr-';
  const sessions = new Map(scenarios.map((s) => [s.id, s]));
  const table = [...sessions.values()].map((s) => {
    const records = turns.map((t) => t.record).filter((t) => t.session === s.id);
    const first = records[0];
    const prs = [...new Set(records.map((r) => r.pr))];
    const features = prs
      .map((n) => '[#' + n + '](' + criteria + n + '/traces/' + links.get(s.id) + ')')
      .join(' ');
    const description =
      first.origin === 'agent-trial'
        ? 'Pair ' +
          first.replay.run +
          ' · ' +
          (first.advice ? 'With guidance' : 'Task alone') +
          ' · ' +
          first.replay.hiddenPassed +
          '/' +
          first.replay.hiddenTotal +
          ' checks'
        : first.input
            .replace(/^Serrano( Lab)? · /, '')
            .replace(/\s+/g, ' ')
            .replaceAll('|', ' / ');
    const label = s.name + ' · ' + description;
    const errors = records.reduce((sum, r) => sum + r.failed, 0);
    return (
      '| [' +
      label +
      '](' +
      raindrop +
      '&view=conversations&event=' +
      first.id +
      ') | ' +
      features +
      ' | ' +
      records.length +
      ' | ' +
      errors +
      ' | ' +
      records.at(-1).status +
      ' |'
    );
  });
  assert.equal(table.length, links.size);
  assert(table.every((line) => !/[\r\n]/.test(line) && line.split('|').length === 7));
  writeFileSync(
    'TRACES.md',
    [
      '# Serrano Lab trace index',
      '',
      'Each session name opens Raindrop. A PR number opens the same session in Criteria under that feature. A mixed session can have several links. See the [case index](CASES.md) and [browser checks](BROWSERS.md) for individual findings.',
      '',
      'Verified against the Raindrop export and Thought on ' +
        new Date().toLocaleDateString('en-GB', {
          timeZone: 'America/Argentina/Buenos_Aires',
          dateStyle: 'long',
        }) +
        '.',
      '',
      '- ' + rd.size + ' unique turns in ' + links.size + ' sessions',
      '- ' + calls + ' tool calls including ' + failures + ' errors and expected rejections',
      '- ' + live.length + ' Thought events including hooks, calls and results',
      '- SHA-256 of ordered turn hashes `' + fingerprint + '`',
      '',
      '| Raindrop session | Criteria | Turns | Tool errors | Last outcome |',
      '| --- | --- | ---: | ---: | --- |',
      ...table,
      '',
    ].join('\n'),
  );
  writeFileSync(
    'CASES.md',
    caseIndex(
      turns.map((t) => t.record),
      links,
    ),
  );
  writeFileSync(
    'BROWSERS.md',
    browserIndex(
      turns.map((t) => t.record),
      links,
    ),
  );
  mkdirSync('reports', { recursive: true });
  writeFileSync('reports/serrano-review.html', reviewPage(turns, links, totals));
  writeFileSync('traces/verified.json', JSON.stringify(totals, null, 2) + '\n');
}
