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
  assert.equal(children.length, 31);
  assert.equal(new Set(children.map((e) => e.subagentId)).size, children.length);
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
    const pair = turns
      .map((t) => t.record)
      .filter((r) => r.origin === 'test-replay' && r.replay.task === task);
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
import reload from '../traces/reload.json' with { type: 'json' };
import choices from '../traces/choices.json' with { type: 'json' };
import focus from '../traces/focus.json' with { type: 'json' };
import corrections from '../traces/corrections.json' with { type: 'json' };
import wholesale from '../traces/wholesale.json' with { type: 'json' };
import engines from '../traces/engines.json' with { type: 'json' };
test('the first two releases remain identical after a new batch', () => {
  const published = turns.slice(0, 181);
  assert.equal(
    digest(published.map((t) => t.sha).join('\n')),
    '50417f353eba6c3fb86a020958d284993c9896ac93f763a06c65a43b703e2b01',
  );
  assert.equal(thoughtEvents(published).length, 1233);
});
test('each simulated step finishes before the next turn in the same session', () => {
  const last = new Map();
  for (const { record: r } of turns) {
    const begin = Date.parse(r.timestamp);
    assert((last.get(r.session) ?? 0) < begin, r.id);
    last.set(r.session, begin + r.durationMs);
    for (const op of r.tools) {
      assert(
        Date.parse(op.start) >= begin && Date.parse(op.start) + op.durationMs <= begin + r.durationMs,
        op.callId,
      );
    }
  }
});
test('browser matrix is complete and each failed call belongs to one error group', () => {
  const groups = Map.groupBy(engines, (r) => r.engine);
  assert.deepEqual([...groups.keys()], ['chromium', 'webkit', 'firefox']);
  const expectedTitles = new Set(engines.map((r) => r.title));
  assert.equal(expectedTitles.size, 59);
  for (const samples of groups.values()) {
    assert.deepEqual(new Set(samples.map((r) => r.title)), expectedTitles);
    assert.equal(samples.flatMap((r) => r.requests).length, 118);
    assert.deepEqual(
      samples.flatMap((r) => r.requests.filter((q) => q.status >= 400).map((q) => q.code)).sort(),
      ['OUT_OF_STOCK', 'PAYMENT_DECLINED', 'PAYMENT_TIMEOUT', 'PRICE_CHANGED'],
    );
    assert(samples.every((r) => r.status === 'passed'));
  }
  const failures = turns.map((t) => t.record).filter((r) => r.batch === 'checkout-03' && r.failed);
  assert.deepEqual(
    new Set(failures.map((r) => r.failureScope)),
    new Set(['expected', 'test', 'environment', 'product', 'injected']),
  );
  for (const r of failures) {
    assert.equal(r.failureScope === 'expected', r.expectedErrors > 0);
    assert.equal(r.failureScope === 'injected', !!r.replay);
    assert(logs.filter((e) => e.turnId === r.id).every((e) => e.payload.failure_scope === r.failureScope));
  }
});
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
for (const [batch, fixtures, errorCount] of [
  ['storefront-02', browser, 3],
  ['checkout-03', engines, 12],
  ['wholesale-05', wholesale, 12],
  ['spelling-06', corrections, 12],
  ['followup-07', focus, 0],
  ['choices-08', choices, 0],
  ['history-09', reload, 0],
])
  test(batch + ' browser actions and expected server errors are attached to the corresponding checks', () => {
    const actual = turns
      .map((t) => t.record)
      .filter((r) => r.batch === batch && r.origin === 'browser-check');
    assert.equal(actual.length, fixtures.length);
    assert.equal(new Set(actual.map((r) => r.engine + ' ' + r.evidence)).size, fixtures.length);
    assert.equal(
      actual.reduce((n, r) => n + r.expectedErrors, 0),
      errorCount,
    );
    for (const row of fixtures) {
      const r = actual.find((r) => r.evidence === row.title && r.engine === row.engine);
      assert(r);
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

test('the three-engine release remains identical when pilot sessions are added', () => {
  const published = turns.slice(0, 408);
  assert.equal(
    digest(published.map((t) => t.sha).join('\n')),
    '1f3637cdcf98e679ac30df89b5dae9ecaca07c624634c5359394fb5c6fc60ed6',
  );
  assert.equal(thoughtEvents(published).length, 3001);
});
test('Sol trials keep the public answer and the same task on both sides of each pair', () => {
  const trials = turns.filter((t) => t.record.origin === 'agent-trial').map((t) => t.record);
  assert.equal(trials.length, 12);
  for (const pair of Map.groupBy(trials, (r) => r.replay.task + '-' + r.replay.run).values()) {
    const a = pair.find((r) => r.replay.side === 'with'),
      b = pair.find((r) => r.replay.side === 'without');
    assert.equal(a.input, b.input);
    assert(a.advice && a.replay.insight && !b.advice && !b.replay.insight);
    for (const r of pair) {
      assert.equal(digest(r.output), r.replay.answerHash);
      const prompt = logs.find((l) => l.turnId === r.id && l.payload.hook_event_name === 'UserPromptSubmit');
      assert.equal(prompt.payload.trial_side, r.replay.side);
      assert.equal(prompt.payload.hidden_passed, r.replay.hiddenPassed);
      assert.equal(prompt.payload.hidden_total, r.replay.hiddenTotal);
      assert.equal(prompt.payload.guidance, r.advice);
      assert.equal(prompt.payload.model, 'gpt-6.2-sol');
      assert.equal(r.replay.passed, r.replay.hiddenPassed === r.replay.hiddenTotal);
    }
  }
});
test('the paired pilot keeps its verified records and turns when the shop changes', () => {
  const published = turns.slice(0, 425);
  assert.equal(
    digest(published.map((t) => t.sha).join('\n')),
    '87340db6cf188058d2a93188e7b7ba2104f15b70a76c72f934143073e299faf9',
  );
  assert.equal(thoughtEvents(published).length, 3177);
});
test('repeat checks refer to the same test and browser on the earlier build', () => {
  const rows = turns.map((t) => t.record);
  const retests = rows.filter((r) => r.baselineTurn);
  assert.equal(retests.length, 177 + 216 + 21 + 24 + 3);
  assert.equal(new Set(retests.map((r) => r.baselineTurn)).size, 177 + 216 + 21 + 24 + 3);
  const releases = {
    'wholesale-05': ['checkout-03', 'list-links'],
    'spelling-06': ['wholesale-05', 'weight-correction'],
    'followup-07': ['spelling-06', 'plural-search'],
    'choices-08': ['followup-07', 'search-choices'],
    'history-09': ['choices-08', 'choice-history'],
  };
  for (const r of retests) {
    const [previous, revision] = releases[r.batch];
    const before = rows.find((t) => t.id === r.baselineTurn);
    assert.equal(before.batch, previous);
    assert.equal(before.evidence, r.evidence);
    assert.equal(before.engine, r.engine);
    assert.equal(before.caseId, r.caseId);
    assert.equal(r.testedRevision, features[revision][1]);
  }
  const applied = rows.find((r) => r.insight);
  assert(applied);
  assert(
    rows.some(
      (r) =>
        r.origin === 'agent-trial' && r.replay.insight === applied.insight && r.advice === applied.advice,
    ),
  );
});

test('the wholesale release is immutable after the search improvement', () => {
  const prefix = turns.slice(0, 671);
  assert.equal(
    digest(prefix.map((t) => t.sha).join('\n')),
    '214345cbf5f5188360648e241c3d9905fabbff5951e9b060deb00613af52faff',
  );
  assert.equal(thoughtEvents(prefix).length, 5161);
});
test('each new test selection has its paired task, measured score and source, with guidance only on the chosen side', () => {
  const probes = turns.map((t) => t.record).filter((r) => r.origin === 'agent-probe');
  const pairs = Map.groupBy(probes, (r) => r.replay.task + ' ' + r.replay.run);
  assert.equal(pairs.size, 8);
  for (const pair of pairs.values()) {
    assert.equal(pair.length, 2);
    assert.equal(pair[0].input, pair[1].input);
    assert.notEqual(pair[0].replay.side, pair[1].replay.side);
    for (const r of pair) {
      assert.equal(r.replay.answerHash, digest(r.output));
      assert.equal(r.replay.missed.length, 4 - r.replay.hiddenPassed);
      assert.equal(r.failed, Number(r.replay.missed.length !== 0));
      assert.equal(Boolean(r.advice), r.replay.side === 'with');
      const events = logs.filter((e) => e.turnId === r.id);
      assert(
        events.every(
          (e) =>
            e.payload.faults_detected === r.replay.hiddenPassed && e.payload.tip_group === r.replay.topic,
        ),
      );
      assert.equal(
        events.filter((e) => e.payload.type === 'attachment').length,
        Number(r.replay.side === 'with'),
      );
    }
  }
});

test('the first 924 turns keep the original inputs and scores after the guided trials', () => {
  const prefix = turns.slice(0, 924);
  assert.equal(
    digest(prefix.map((t) => t.sha).join('\n')),
    '81c319b86f62e5cbb85dd8d267faba5ae8a5a94fab804bf5aa3be4c40076a852',
  );
  assert.equal(thoughtEvents(prefix).length, 7273);
});

test('the guided plural searches lead from the original replies to the fix in three browsers', () => {
  const rows = turns.map((t) => t.record);
  const findings = rows.filter((r) => r.caseId === 'plural-alias' && r.sourceTurn);
  assert.equal(findings.length, 2);
  for (const finding of findings) {
    const source = rows.find((t) => t.id === finding.sourceTurn);
    assert.equal(source.replay.topic, 'revised');
    assert.equal(source.replay.side, 'with');
    assert(source.replay.missed.includes('plural'));
    assert.equal(source.testedRevision, finding.testedRevision);
    assert.equal(finding.failureScope, 'product');
    assert(finding.input.includes(JSON.parse(source.output)[0]));
    assert(logs.filter((e) => e.turnId === finding.id).every((e) => e.payload.source_turn_id === source.id));
  }
  const results = rows.filter((r) => r.caseId === 'plural-alias' && r.engine && r.batch === 'followup-07');
  assert.deepEqual(
    results.map((r) => r.engine),
    ['chromium', 'webkit', 'firefox'],
  );
  for (const r of results) {
    assert.equal(r.testedRevision, features['plural-search'][1]);
    assert.equal(r.failed, 0);
    assert.equal(r.tools[1].output.startsWith('200'), true);
  }
});
