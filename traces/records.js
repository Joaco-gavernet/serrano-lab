import { createHash } from 'node:crypto';
import { scenarios, features, repo, dataset, root } from './scenarios.js';

export const installation = {
  id: '570891e3-ec94-4a30-b203-f115affb7af0',
  host: 'serrano-lab',
  osUser: 'Joaco-gavernet',
  thoughtVersion: 'synthetic-01',
};
export const digest = (text) => createHash('sha256').update(text).digest('hex');
const iso = (ms) => new Date(ms).toISOString();
const previousCases = {
  'two-tabs': dataset + '-open-cart-turn-02',
  'line-order': dataset + '-open-retry-turn-02',
};
const start = Date.parse('2026-12-12T14:00:00Z');

export const turns = scenarios.flatMap((s) =>
  s.rows.map((row, n) => {
    const id = s.actual[n] ?? s.id + '-turn-' + String((s.offset ?? 0) + n + 1).padStart(2, '0');
    const at = start + (row.minute ?? s.minute) * 60000 + (row.minute == null ? n * 41000 : 0);
    const [pr, commit] = features[row.feature];
    const gap = s.batch ? 2200 : 3600;
    const tools = row.tools.map((op, i) => ({
      ...op,
      callId: id + '-call-' + (i + 1),
      start: iso(at + 1200 + i * gap),
      durationMs: s.batch
        ? 500 + (parseInt(digest(id + i).slice(0, 4), 16) % 1400)
        : 500 + (parseInt(digest(id + i).slice(0, 4), 16) % 2600),
    }));
    const failed = tools.filter((t) => t.error).length;
    const record = {
      dataset,
      synthetic: true,
      origin: row.origin ?? (s.actual[n] ? 'development-summary' : s.replay ? 'test-replay' : 'scenario'),
      ...(s.batch
        ? {
            batch: s.batch,
            caseId: row.caseId,
            phase: row.phase,
            ...(row.evidence ? { evidence: row.evidence } : {}),
            ...(row.failureScope ? { failureScope: row.failureScope } : {}),
            ...(row.engine ? { engine: row.engine } : {}),
            ...(row.insight ? { insight: row.insight } : {}),
            ...(row.baselineTurn ? { baselineTurn: row.baselineTurn } : {}),
            ...(row.testedRevision ? { testedRevision: row.testedRevision } : {}),
            ...(row.sourceTurn ? { sourceTurn: row.sourceTurn } : {}),
            ...(previousCases[row.caseId] ? { relatedTurn: previousCases[row.caseId] } : {}),
            expectedErrors: tools.filter((t) => t.error && t.expected).length,
          }
        : {}),
      session: s.id,
      name: s.name,
      parent: s.name === 'lead' ? null : root,
      id,
      ordinal: (s.offset ?? 0) + n + 1,
      model: s.model,
      effort: s.name === 'lead' ? 'orchestrator' : s.model.includes('terra') ? 'medium' : 'low',
      repo,
      feature: row.feature,
      branch: 'codex/' + row.feature,
      pr,
      commit,
      timestamp: iso(at),
      durationMs: 3200 + gap * tools.length,
      input: row.input,
      output: row.output,
      tools,
      failed,
      status: row.status ?? (failed ? 'recovered' : 'passed'),
      ...(s.replay ? { replay: s.replay } : {}),
      ...(row.advice ? { advice: row.advice } : {}),
    };
    const json = JSON.stringify(record);
    return { record, json, sha: digest(json), first: n === 0, last: n === s.rows.length - 1 };
  }),
);

export function tags(r) {
  return r.batch
    ? {
        batch: r.batch,
        ...(r.origin === 'agent-trial' || r.origin === 'agent-probe'
          ? {
              experiment: r.replay.experiment,
              trial_task: r.replay.task,
              trial_run: r.replay.run,
              trial_side: r.replay.side,
              hidden_passed: r.replay.hiddenPassed,
              hidden_total: r.replay.hiddenTotal,
              agent_ms: r.replay.agentMs,
              ...(r.origin === 'agent-probe'
                ? {
                    tip_group: r.replay.topic,
                    faults_detected: r.replay.hiddenPassed,
                    ...(r.replay.missed.length ? { missed_faults: r.replay.missed.join(',') } : {}),
                  }
                : {}),
              ...(r.advice ? { insight: r.replay.insight, guidance: r.advice } : {}),
            }
          : {}),
        case_id: r.caseId,
        phase: r.phase,
        expected_errors: r.expectedErrors,
        origin: r.origin,
        ...(r.relatedTurn ? { related_turn_id: r.relatedTurn } : {}),
        ...(r.evidence ? { browser_test: r.evidence } : {}),
        ...(r.failureScope ? { failure_scope: r.failureScope } : {}),
        ...(r.engine ? { browser_engine: r.engine } : {}),
        ...(r.insight ? { insight: r.insight, guidance: r.advice } : {}),
        ...(r.baselineTurn ? { baseline_turn_id: r.baselineTurn } : {}),
        ...(r.testedRevision ? { tested_revision: r.testedRevision } : {}),
        ...(r.sourceTurn ? { source_turn_id: r.sourceTurn } : {}),
      }
    : {};
}

export function thoughtEvents(rows = turns) {
  const events = [];
  for (const { record: r, json, sha, first, last } of rows) {
    const t = Date.parse(r.timestamp),
      end = t + r.durationMs;
    const agent = r.replay ? 'claude' : 'codex';
    const meta = {
      dataset,
      synthetic: true,
      sample_id: r.id,
      ...tags(r),
      sample_sha256: sha,
      feature: r.feature,
      model: r.model,
      parent_session_id: r.parent,
      status: r.status,
    };
    const emit = (kind, time, data, subagentId) =>
      events.push({
        seq: events.length + 1,
        agent,
        kind,
        sessionId: r.session,
        turnId: r.id,
        readAt: iso(time),
        ...(subagentId ? { subagentId } : {}),
        payload: { ...meta, ...data },
        ...(data.hook_event_name === 'UserPromptSubmit'
          ? { git: { repo, branch: r.branch, commit: r.commit } }
          : {}),
      });
    const hook = (name, time, fields = {}, child) =>
      emit(
        'hook',
        time,
        {
          session_id: r.session,
          hook_event_name: name,
          ...(r.replay ? { prompt_id: r.id } : { turn_id: r.id }),
          ...fields,
        },
        child,
      );
    const line = (time, type, fields) => emit('transcript', time, { timestamp: iso(time), type, ...fields });
    if (first) hook('SessionStart', t - 1, { source: r.ordinal === 1 ? 'startup' : 'resume' });
    hook('UserPromptSubmit', t, { prompt: r.input, sample_record: json });
    if (r.replay) {
      line(t + 1, 'user', { message: { content: r.input } });
      if (r.advice)
        line(t + 2, 'attachment', {
          attachment: { type: 'hook_additional_context', content: ['[thought] ' + r.advice] },
        });
    }
    for (const op of r.tools) {
      const a = Date.parse(op.start),
        b = a + op.durationMs;
      if (op.child) {
        hook(
          op.name === 'spawn_agent' ? 'SubagentStart' : 'SubagentStop',
          a,
          {
            agent_id: op.child,
            agent_type: op.input,
            tool_use_id: op.callId,
            last_assistant_message: op.output,
          },
          op.child,
        );
      }
      if (r.replay) {
        const name = op.name === 'exec_command' ? 'Bash' : op.name === 'apply_patch' ? 'Edit' : 'Read';
        line(a, 'assistant', {
          message: {
            model: r.model,
            id: op.callId,
            content: [
              {
                type: 'tool_use',
                id: op.callId,
                name,
                input: name === 'Bash' ? { command: op.input } : { file_path: op.input },
              },
            ],
          },
        });
        line(b, 'user', {
          message: {
            content: [
              { type: 'tool_result', tool_use_id: op.callId, is_error: op.error, content: op.output },
            ],
          },
        });
      } else {
        line(a, 'response_item', {
          payload: { type: 'function_call', name: op.name, arguments: op.input, call_id: op.callId },
        });
        line(b, 'response_item', {
          payload: {
            type: 'function_call_output',
            output: op.output,
            call_id: op.callId,
            is_error: op.error,
          },
        });
      }
    }
    if (r.replay)
      line(end, 'assistant', {
        message: { id: r.id, model: r.model, content: [{ type: 'text', text: r.output }] },
      });
    else hook('Stop', end, { last_assistant_message: r.output });
    if (last) hook('SessionEnd', end + 1, { reason: r.status });
  }
  return events;
}
