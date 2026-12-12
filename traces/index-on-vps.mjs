// Use the Thought repositories for analysis. The installed log is append-only.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { drizzle } from 'drizzle-orm/node-postgres';
import { sql } from 'drizzle-orm';
import { AnalysisService } from './dist/analysis/analysis.service.js';
import { AnalysisRepository } from './dist/analysis/analysis.repository.js';
import { InsightsRepository } from './dist/analysis/insights.repository.js';
import { synthesisSchema } from './dist/analysis/insights.schemas.js';
import { ViewerService } from './dist/viewer/viewer.service.js';
import { playback } from './dist/viewer/playback.js';

const { repo, dataset, pulls, installation, checks, comparisons, guide } = sample;
assert.equal(repo, 'Joaco-gavernet/serrano-lab');
assert.equal(dataset, 'serrano-rsi-01');
assert.equal(installation, '570891e3-ec94-4a30-b203-f115affb7af0');
const db = drizzle(process.env.DATABASE_URL);
const ar = new AnalysisRepository(db);
const insights = new InsightsRepository(db);
const viewer = new ViewerService(db);
try {
  const { rows } = await db.execute(sql`
    select e.data->>'sample_record' as record, e.turn_id as id, e.data->>'sample_sha256' as hash
    from events e where installation_id=${installation} and type='UserPromptSubmit' order by seq`);
  assert.deepEqual(
    rows.map((r) => [r.id, r.hash]),
    checks,
  );
  const records = rows.map((r) => {
    assert.equal(createHash('sha256').update(r.record).digest('hex'), r.hash);
    const turn = JSON.parse(r.record);
    assert.equal(turn.repo, repo);
    assert.equal(turn.dataset, dataset);
    return turn;
  });
  const source = {
    defaultBranch: async () => 'main',
    pulls: async () => pulls,
    files: async (_, n) => pulls.find((p) => p.number === n).files,
  };
  const summary = await new AnalysisService(ar, source).sync({ repo, abandonAfterHours: 24 });
  console.log('GitHub links', summary);
  const attempts = await insights.attemptsOf(repo);
  assert.equal(attempts.length, pulls.length);
  const existing = await insights.active(repo);
  for (const a of attempts) {
    // The deployed digest reads Claude transcripts. Count the canonical
    // calls for Codex too, only on this branch for multi-feature sessions.
    const group = records.filter((r) => r.branch === a.branch);
    const sessions = new Set(group.map((r) => r.session));
    assert.equal(sessions.size, a.sessionIds.length);
    const tools = group.flatMap((r) => r.tools);
    const failed = tools.filter((op) => op.error);
    const counts = new Map();
    for (const op of failed) counts.set(op.input, (counts.get(op.input) ?? 0) + 1);
    const reads = new Set(tools.filter((op) => op.name === 'read_file').map((op) => op.input));
    const edits = new Set(tools.filter((op) => op.name === 'apply_patch').map((op) => op.input));
    const models = [...new Set(group.map((r) => r.model))];
    const metrics = {
      sessions: sessions.size,
      prompts: group.length,
      assistantMessages: group.length,
      interruptions: group.filter((r) => ['interrupted', 'cancelled'].includes(r.status)).length,
      toolCalls: tools.length,
      failedToolCalls: failed.length,
      failedCommands: [...counts].filter(([, n]) => n > 1).map(([command, count]) => ({ command, count })),
      filesRead: reads.size,
      filesEdited: edits.size,
      filesReadNotEdited: [...reads].filter((f) => !edits.has(f)).length,
      tokens: { total: null },
      costUsd: null,
      tokensBeforeFirstEdit: null,
      durationMs: group.reduce((sum, r) => sum + r.durationMs, 0),
      model: models.join(' / '),
      subagents: new Set(tools.map((t) => t.child).filter(Boolean)).size,
    };
    await ar.setMetrics(a.id, metrics);
  }
  const groups = Map.groupBy(
    comparisons,
    ([, feature]) =>
      ({
        checkout: 'endpoint',
        catalog: 'ux',
        orders: 'data',
        'confirmed-price': 'other',
        'order-savings': 'other',
        'search-recovery': 'other',
      })[feature] ?? 'tests',
  );
  for (const [category, group] of groups) {
    // Replacing a populated category would deactivate its existing guidance.
    if (existing.some((row) => row.category === category)) continue;
    const found = synthesisSchema.parse({
      insights: group.map(([task, feature, , advice, reason, when]) => ({
        kind: 'repo',
        text: advice,
        appliesWhen: when,
        evidence: [{ attempt: 'codex/' + feature, detail: reason }],
        savings: 'One failed regression check avoided in the ' + task + ' fixture.',
      })),
    });
    await insights.replaceInsights(repo, category, found.insights, 'synthetic-fixture', dataset);
  }
  // Publish the documented test case once, preserving all active categories.
  const examples = records.filter(
    (r) => r.origin === 'agent-probe' && r.caseId === 'probe-spelling' && r.replay.topic !== 'revised',
  );
  assert.equal(examples.length, 4);
  assert(examples.every((r) => r.replay.missed.includes('plural')));
  const priorDocs = existing.filter((r) => r.category === 'docs');
  if (!priorDocs.length) {
    const found = synthesisSchema.parse({ insights: [{ kind: 'repo', ...guide }] });
    await insights.replaceInsights(repo, 'docs', found.insights, 'synthetic-fixture', dataset);
  } else {
    assert(priorDocs.some((r) => r.text === guide.text));
  }
  const replayRows = records.filter((r) => r.replay);
  const guidance = await viewer.insights(repo);
  assert.equal(guidance.length, comparisons.length + 1);
  assert(existing.every((old) => guidance.some((r) => r.id === old.id && r.text === old.text)));
  assert(guidance.some((r) => r.text === guide.text));
  for (const r of records.filter((r) => r.insight)) {
    assert.equal(guidance.find((i) => i.id === r.insight)?.text, r.advice);
  }
  for (const r of replayRows.filter((r) => r.replay.insight)) {
    assert.equal(guidance.find((i) => i.id === r.replay.insight)?.text, r.advice);
  }
  for (const [experiment, rows] of Map.groupBy(replayRows, (r) => r.replay.experiment ?? 'regressions')) {
    const runs = rows.map((r) => ({
      task: r.replay.task,
      side: r.replay.side,
      run: r.replay.run ?? 1,
      prompt: r.input,
      sessionId: r.session,
      costUsd: null,
      turns: 1,
      durationS: (r.replay.agentMs ?? r.durationMs) / 1000,
      checkPassed: r.replay.passed,
      patchLines:
        r.origin === 'agent-probe'
          ? 0
          : r.origin === 'agent-trial'
            ? r.output.split('\n').length
            : Number(r.replay.passed),
      evaluation: {
        testsRun: true,
        files: [r.replay.file],
        ...(r.replay.hiddenTotal !== undefined
          ? { hiddenPassed: r.replay.hiddenPassed, hiddenTotal: r.replay.hiddenTotal }
          : {}),
      },
    }));
    const res = await fetch('http://127.0.0.1:3000/v1/analysis/replays', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.INGEST_TOKEN },
      body: JSON.stringify({ repo, experiment: dataset + '-' + experiment, model: 'gpt-6.2-sol', runs }),
    });
    assert.equal(res.status, 200);
    assert.equal((await res.json()).saved, runs.length);
  }
  const indexed = await viewer.features(repo),
    linked = indexed.flatMap((a) => a.sessions.map((s) => s.externalId));
  assert.deepEqual(new Set(linked), new Set(records.map((r) => r.session)));
  for (const feature of indexed) {
    const expected = new Set(records.filter((r) => r.branch === feature.branch).map((r) => r.session));
    assert.deepEqual(new Set(feature.sessions.map((s) => s.externalId)), expected);
    assert.equal(feature.sessions.length, expected.size);
  }
  // Confirm the actual viewer can resolve every prompt, reply, and tool pair.
  const bySession = Map.groupBy(records, (r) => r.session);
  const viewerIds = new Map(indexed.flatMap((a) => a.sessions.map((s) => [s.externalId, s.id])));
  let displayed = 0;
  for (const [external, group] of bySession) {
    const events = await viewer.events(viewerIds.get(external), 0, 1000);
    assert(events.every((e) => e.installationId === installation));
    const byTurn = Map.groupBy(events, (e) => e.turnId);
    for (const r of group) {
      const lines = byTurn.get(r.id);
      assert(lines.some((l) => l.role === 'user' && l.conversation && l.text));
      assert(lines.some((l) => l.role === 'assistant' && l.conversation && l.text));
      for (const tool of r.tools) {
        const pair = lines.filter(
          (l) => l.callId === tool.callId && l.conversation && ['tool', 'result'].includes(l.role),
        );
        assert.deepEqual(
          pair.map((l) => l.role),
          ['tool', 'result'],
          tool.callId,
        );
      }
      displayed++;
    }
  }
  assert.equal(displayed, records.length);
  assert.equal(
    indexed.reduce((sum, a) => sum + a.metrics.toolCalls, 0),
    records.flatMap((r) => r.tools).length,
  );
  const replays = await viewer.replays(repo);
  assert.equal(replays.length, replayRows.length);
  for (const r of replays) {
    const stored = replayRows.find((t) => t.session === r.session.externalId);
    assert.equal(r.experiment, dataset + '-' + (stored.replay.experiment ?? 'regressions'));
    assert.equal(r.run, stored.replay.run ?? 1);
    assert.equal(r.side, stored.replay.side);
    assert.equal(r.prompt, stored.input);
    assert.equal(r.evaluation.hiddenPassed, stored.replay.hiddenPassed);
    assert.equal(r.evaluation.hiddenTotal, stored.replay.hiddenTotal);
    const play = playback(await ar.eventsOf([r.session.id]));
    assert(play.lines.some((l) => l.kind === 'result' && l.ok === r.checkPassed));
    assert.equal(
      play.lines.some((l) => l.kind === 'advice'),
      r.side === 'with',
    );
  }
  console.log({
    turnsVerified: records.length,
    displayed,
    sessions: new Set(linked).size,
    links: linked.length,
    insights: guidance.length,
    replays: replays.length,
    calls: indexed.map((a) => [a.branch, a.metrics.toolCalls, a.metrics.failedToolCalls]),
  });
} finally {
  await db.$client.end();
}
