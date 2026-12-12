import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, mkdirSync, appendFileSync } from 'node:fs';
import { channel } from 'node:diagnostics_channel';
import assert from 'node:assert/strict';

import { project, dataset } from './scenarios.js';
import { turns, thoughtEvents, installation, digest, tags } from './records.js';

// Nothing in a verified prefix can be sent again, even from a new checkout.
const verified = JSON.parse(readFileSync('traces/verified.json', 'utf8'));
assert.equal(verified.dataset, dataset);
const prefix = turns.slice(0, verified.turns);
assert.equal(verified.turns, prefix.length);
assert.equal(
  verified.fingerprint,
  digest(prefix.map((t) => t.sha).join('\n')),
  'A previously published record changed.',
);
assert.equal(verified.thoughtEvents, thoughtEvents(prefix).length);
const rows = turns.slice(verified.turns);
const logs = thoughtEvents().slice(verified.thoughtEvents);
const spans = rows.reduce((n, t) => n + t.record.tools.length, 0);
assert.equal(new Set(turns.map((t) => t.record.id)).size, turns.length);
console.log({
  project,
  dataset,
  verifiedDatasetTurns: verified.datasetTurns,
  raindropEvents: verified.raindropEvents,
  datasetOnly: verified.datasetOnly,
  appending: rows.length,
  spans,
  thoughtEvents: logs.length,
});
if (!rows.length || !process.argv.includes('--send')) process.exit(0);
assert(process.env.RAINDROP_WRITE_KEY, 'Set RAINDROP_WRITE_KEY');
const { default: Raindrop } = await import('raindrop-ai');
const remote = `let body='';for await(const part of process.stdin) body+=part;
const res=await fetch('http://127.0.0.1:3000/v1/events',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+process.env.INGEST_TOKEN},body});
if(!res.ok)throw Error('Thought '+res.status);console.log(JSON.stringify(await res.json()));`;
for (let i = 0; i < logs.length; i += 400) {
  const events = logs.slice(i, i + 400);
  const result = JSON.parse(
    execFileSync(
      'ssh',
      ['-T', 'server-83', 'docker exec -i thought-api-1 node --input-type=module -e "' + remote + '"'],
      { input: JSON.stringify({ installation, events }), encoding: 'utf8' },
    ),
  );
  console.log('Thought', result);
  assert.deepEqual(result.rejected, []);
  assert.equal(result.accepted + result.duplicates, events.length);
}

// The SDK counts some 4xx responses as delivered. Check HTTP status and
// project on both transports before saving a receipt for each turn.
const ack = { events: new Map(), spans: new Set(), errors: [] };
const bodies = new WeakMap();
channel('undici:request:bodyChunkSent').subscribe(({ request, chunk }) => {
  if (request.origin === 'https://api.raindrop.ai')
    bodies.set(request, Buffer.concat([bodies.get(request) ?? Buffer.alloc(0), chunk]));
});
channel('undici:request:headers').subscribe(({ request, response }) => {
  if (request.origin !== 'https://api.raindrop.ai') return;
  const headers = Array.isArray(request.headers) ? request.headers.join('\n') : request.headers;
  const routed = new RegExp('x-raindrop-project-id[:\\s]+serrano-lab(?:\\s|$)', 'i').test(headers);
  if (response.statusCode < 200 || response.statusCode >= 300 || !routed)
    ack.errors.push([request.path, response.statusCode, routed]);
  else
    try {
      const body = JSON.parse(bodies.get(request).toString());
      if (request.path === '/v1/events/track_partial') {
        // A long flush can send the initial record and the final answer separately.
        const state = ack.events.get(body.event_id) ?? {};
        if (body.properties?.sample_record) state.json = body.properties.sample_record;
        if (body.is_pending === false) state.done = true;
        ack.events.set(body.event_id, state);
      }
      if (request.path === '/v1/traces')
        for (const resource of body.resourceSpans)
          for (const scope of resource.scopeSpans)
            for (const span of scope.spans)
              ack.spans.add(span.attributes.find((a) => a.key.endsWith('.call_id')).value.stringValue);
    } catch {
      ack.errors.push(['unrecognized payload', request.path]);
    }
});
mkdirSync('.local', { recursive: true });
const receipt = '.local/' + dataset + '.jsonl';
const sent = new Map(
  (existsSync(receipt) ? readFileSync(receipt, 'utf8') : '')
    .split('\n')
    .filter(Boolean)
    .map((s) => {
      const a = JSON.parse(s);
      return [a.id, a.sha];
    }),
);
const client = new Raindrop({
  writeKey: process.env.RAINDROP_WRITE_KEY,
  projectId: project,
  appGit: false,
  localWorkshopUrl: false,
  useExternalOtel: true,
  bypassOtelForTools: true,
  flushTimeoutMs: 30000,
});
async function send({ record: r, sha, json }) {
  const interaction = client.begin({
    eventId: r.id,
    userId: 'serrano-demo',
    event: 'serrano_turn',
    convoId: r.session,
    timestamp: r.timestamp,
    model: r.model,
    input: r.input,
    properties: {
      dataset,
      synthetic: true,
      sample_id: r.id,
      ...tags(r),
      sample_sha256: sha,
      sample_record: json,
      session_name: r.name,
      repo: r.repo,
      branch: r.branch,
      feature: r.feature,
      pr: r.pr,
      parent_session_id: r.parent,
      origin: r.origin,
      effort: r.effort,
      tools: r.tools.map((t) => t.name),
      duration_ms: r.durationMs,
      failed_tools: r.failed,
      status: r.status,
      'raindrop.app.commit_sha': r.commit,
    },
  });
  for (const tool of r.tools)
    interaction.trackTool({
      name: tool.name,
      input: tool.input,
      output: tool.output,
      startTime: new Date(tool.start),
      durationMs: tool.durationMs,
      error: tool.error ? tool.output : undefined,
      properties: {
        call_id: tool.callId,
        ...(tool.expected ? { expected_rejection: true } : {}),
        ...(tool.child ? { child_session_id: tool.child } : {}),
      },
    });
  await interaction.finish({ output: r.output });
}
const pending = rows.filter(({ record, sha }) => {
  if (!sent.has(record.id)) return true;
  assert.equal(sent.get(record.id), sha);
  return false;
});
try {
  for (let i = 0; i < pending.length; i += 5) {
    const batch = pending.slice(i, i + 5);
    await Promise.all(batch.map(send));
    const result = await client.forceFlush();
    assert(result.delivered, JSON.stringify(result));
    assert.deepEqual(ack.errors, []);
    for (const { record: r, json, sha } of batch) {
      const acked = ack.events.get(r.id);
      assert(acked?.done && acked.json === json, 'Missing or changed turn ' + r.id);
      for (const tool of r.tools) assert(ack.spans.has(tool.callId), 'Missing tool ' + tool.callId);
      appendFileSync(receipt, JSON.stringify({ id: r.id, sha, spans: r.tools.length }) + '\n');
    }
    console.log('Raindrop acknowledged', ack.events.size, 'turns and', ack.spans.size, 'spans');
  }
} finally {
  await client.close();
}
