// Compare the project-only Raindrop JSON export with actual Thought payloads.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { turns, thoughtEvents, installation, digest } from './records.js';
import { dataset, project, repo, scenarios } from './scenarios.js';

const file = process.argv[2];
assert(file, 'Supply the JSON export from the Serrano Lab all-events view.');
const exported = JSON.parse(readFileSync(file, 'utf8'));
const query = `select json_build_object('seq',e.seq,'turn',e.turn_id,'subagent',e.subagent_id,
  'session',s.external_id,'internal',s.id,'agent',s.agent,'event',e.data,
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
  { input: query, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 },
)
  .trim()
  .split('\n')
  .map((s) => JSON.parse(s));
const events = thoughtEvents();
assert.equal(live.length, events.length);
const links = new Map();
for (const [n, e] of events.entries()) {
  const found = live[n];
  assert.equal(found.seq, e.seq);
  assert.equal(found.at, Date.parse(e.readAt));
  assert.equal(found.turn, e.turnId);
  assert.equal(found.session, e.sessionId);
  assert.equal(found.agent, e.agent);
  assert.equal(found.subagent, e.subagentId ?? null);
  assert.deepEqual(found.event, e.payload);
  for (const key of ['branch', 'commit', 'repo']) assert.equal(found[key], e.git?.[key] ?? null);
  links.set(found.session, found.internal);
}
const rd = new Map(exported.map((e) => [e.event_id, e]));
assert.equal(rd.size, turns.length);
assert.equal(exported.length, rd.size);
assert.equal(new Set(exported.map((t) => t.trace_id)).size, rd.size);
let failures = 0,
  calls = 0;
for (const { record: r, sha, json } of turns) {
  const event = rd.get(r.id);
  assert(event, 'Missing event ' + r.id);
  const props = event.properties;
  assert.equal(props.dataset, dataset);
  assert.equal(props.sample_sha256, sha);
  assert.equal(props.sample_record, json);
  assert.equal(digest(props.sample_record), sha);
  assert.equal(event.convo_id, r.session);
  assert.equal(event.event_timestamp_ms, Date.parse(r.timestamp));
  assert.equal(event.input, r.input);
  assert.equal(event.output, r.output);
  assert.equal(event.tool_call_count, r.tools.length);
  assert.equal(event.tool_error_count, r.failed);
  assert.equal(event.spans, r.tools.length);
  assert.equal(props['raindrop.app.commit_sha'], r.commit);
  failures += event.tool_error_count;
  calls += event.tool_call_count;
}
const fingerprint = digest(turns.map((t) => t.sha).join('\n'));
const totals = {
  dataset,
  turns: rd.size,
  sessions: links.size,
  calls,
  failures,
  thoughtEvents: live.length,
  fingerprint,
};
console.log(totals);
if (process.argv.includes('--report')) {
  const raindrop = 'https://app.raindrop.ai/events?org=6edf683c&project=' + project;
  const criteria = 'http://127.0.0.1:4183/criteria/#/features/' + repo.replace('/', '~') + '~pr-';
  const table = scenarios.map((s) => {
    const records = turns.map((t) => t.record).filter((t) => t.session === s.id);
    const first = records[0];
    const prs = [...new Set(records.map((r) => r.pr))];
    const features = prs
      .map((n) => '[#' + n + '](' + criteria + n + '/traces/' + links.get(s.id) + ')')
      .join(' ');
    const label = s.name + ' · ' + first.input.replace(/^Serrano( Lab)? · /, '');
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
  writeFileSync(
    'TRACES.md',
    [
      '# Serrano Lab trace index',
      '',
      'Each session name opens Raindrop. A PR number opens the same session in Criteria under that feature. A mixed session can have several links.',
      '',
      'Verified on 12 December 2026 against the Raindrop export and the Thought database.',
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
  writeFileSync('traces/verified.json', JSON.stringify(totals, null, 2) + '\n');
}
