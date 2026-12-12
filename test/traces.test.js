import { test } from 'node:test';
import assert from 'node:assert/strict';
import { turns, thoughtEvents, digest } from '../traces/records.js';
import { comparisons, features, scenarios, root, project } from '../traces/scenarios.js';

const logs = thoughtEvents();
test('every published turn has one canonical Thought prompt and the same call results', () => {
  const prompts = logs.filter((e) => e.payload.hook_event_name === 'UserPromptSubmit');
  assert.equal(project, 'serrano-lab');
  assert.equal(new Set(turns.map((t) => t.record.id)).size, turns.length);
  assert.equal(prompts.length, turns.length);
  assert.deepEqual(
    logs.map((e) => e.seq),
    logs.map((_, i) => i + 1),
  );
  for (const { record: r, json, sha } of turns) {
    assert.equal(sha, digest(json));
    const p = prompts.find((e) => e.turnId === r.id);
    assert.equal(p.payload.sample_record, json);
    assert.equal(p.payload.sample_sha256, sha);
    assert.equal(p.sessionId, r.session);
    assert.equal(p.git.branch, r.branch);
    assert.equal(p.git.commit, features[r.feature][1]);
    for (const op of r.tools) {
      const result = logs.find(
        (e) =>
          e.turnId === r.id &&
          ((e.payload.payload?.type === 'function_call_output' && e.payload.payload.call_id === op.callId) ||
            e.payload.message?.content?.[0]?.tool_use_id === op.callId),
      );
      assert.equal(result.payload.payload?.output ?? result.payload.message.content[0].content, op.output);
      assert.equal(result.payload.payload?.is_error ?? result.payload.message.content[0].is_error, op.error);
    }
  }
});
test('only the main session uses Astra and each delegated session has one start and one stop', () => {
  for (const { record: r } of turns) {
    if (r.session === root) assert.equal(r.model, 'gpt-6.3-astra');
    else assert(['gpt-6.2-sol:low', 'gpt-6.1-terra:medium'].includes(r.model + ':' + r.effort));
  }
  const children = logs.filter((e) => e.payload.hook_event_name === 'SubagentStart');
  assert.equal(children.length, 3);
  for (const e of children) {
    assert(scenarios.some((s) => s.id === e.subagentId));
    assert.equal(
      logs.filter((l) => l.subagentId === e.subagentId && l.payload.hook_event_name === 'SubagentStop')
        .length,
      1,
    );
  }
});
test('the set includes long, isolated and interleaved work, interruptions and open findings', () => {
  assert(scenarios.some((s) => s.rows.length >= 30 && new Set(s.rows.map((r) => r.feature)).size === 1));
  assert(scenarios.filter((s) => new Set(s.rows.map((r) => r.feature)).size >= 3).length >= 3);
  for (const key of Object.keys(features))
    assert(scenarios.filter((s) => s.rows.some((r) => r.feature === key)).length >= 2);
  for (const status of [
    'interrupted',
    'cancelled',
    'unresolved',
    'needs_decision',
    'failed',
    'recovered',
    'verified',
  ])
    assert(turns.some((t) => t.record.status === status));
});
test('each comparison links two sessions, an identical prompt, one failed check and one passing check', () => {
  for (const [task] of comparisons) {
    const pair = turns.map((t) => t.record).filter((r) => r.replay?.task === task);
    assert.deepEqual(
      pair.map((r) => r.replay.passed),
      [false, true],
    );
    assert.equal(pair[0].input, pair[1].input);
    assert.equal(pair[0].tools.at(-1).input, pair[1].tools.at(-1).input);
    assert.notEqual(pair[0].session, pair[1].session);
    assert(pair[1].advice);
  }
});

import verified from '../traces/verified.json' with { type: 'json' };
test('the published sample still matches the verified trace set', () => {
  const published = turns.slice(0, verified.turns);
  assert.equal(verified.fingerprint, digest(published.map((t) => t.sha).join('\n')));
  assert.equal(verified.turns, published.length);
  assert.equal(verified.sessions, new Set(published.map((t) => t.record.session)).size);
  assert.equal(verified.thoughtEvents, thoughtEvents(published).length);
  assert.equal(
    verified.calls,
    published.reduce((count, t) => count + t.record.tools.length, 0),
  );
  assert.equal(
    verified.failures,
    published.reduce((count, t) => count + t.record.failed, 0),
  );
});

import browser from '../traces/browser.json' with { type: 'json' };
test('the original research set stays intact when sessions resume', () => {
  const original = turns.slice(0, 116);
  assert.equal(
    digest(original.map((t) => t.sha).join('\n')),
    '7a5459b4f1534d79cbd65b372bacbb6b8b2df1135c4abf1f466fb15b6f99ef57',
  );
  assert.equal(thoughtEvents(original).length, 705);
  const sessions = new Map();
  const ids = new Map();
  for (const { record: r } of turns) {
    const previous = sessions.get(r.session);
    assert.equal(r.ordinal, (previous?.ordinal ?? 0) + 1);
    if (previous) assert(previous.timestamp < r.timestamp, r.name);
    if (r.relatedTurn) assert(['unresolved', 'needs_decision'].includes(ids.get(r.relatedTurn)?.status));
    if (r.batch) {
      const events = logs.filter((l) => l.turnId === r.id);
      assert(
        events.every(
          (e) => e.payload.case_id === r.caseId && e.payload.phase === r.phase && e.payload.batch === r.batch,
        ),
      );
      assert(r.caseId && r.phase);
    }
    ids.set(r.id, r);
    sessions.set(r.session, r);
  }
});
test('browser actions and expected server errors are attached to the corresponding checks', () => {
  const actual = turns
    .map((t) => t.record)
    .filter((r) => r.batch === 'storefront-02' && r.origin === 'browser-check');
  assert.equal(actual.length, browser.length);
  assert.equal(new Set(actual.map((r) => r.evidence)).size, browser.length);
  assert.equal(
    actual.reduce((n, r) => n + r.expectedErrors, 0),
    3,
  );
  for (const row of browser) {
    const r = actual.find((r) => r.evidence === row.title);
    assert.equal(r.tools[0].input, row.file + ' · ' + row.title);
    assert.equal(
      r.tools[0].output,
      row.status +
        ' · ' +
        row.actions +
        ' actions · ' +
        row.assertions +
        ' assertions · ' +
        row.durationMs +
        ' ms',
    );
    assert.equal(r.tools.length, row.requests.length + 1);
    for (const [index, request] of row.requests.entries()) {
      const op = r.tools[index + 1];
      assert.equal(op.input, 'POST ' + request.route);
      assert.equal(op.output, request.status + ' ' + request.code + ' · ' + request.duration_ms + ' ms');
      assert.equal(op.expected, request.status >= 400);
      assert.equal(op.error, op.expected);
    }
  }
});
