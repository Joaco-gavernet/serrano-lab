import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { turns, digest } from './records.js';
import { dataset } from './scenarios.js';

// Output contains the tool messages and reply. The original record preserves timing,
// parent links, Git references, error state and the actual public reply.
function response(r) {
  const messages = [];
  for (const op of r.tools) {
    messages.push(
      {
        role: 'assistant',
        content: null,
        tool_calls: [
          {
            id: op.callId,
            type: 'function',
            function: { name: op.name, arguments: JSON.stringify({ input: op.input }) },
          },
        ],
      },
      { role: 'tool', tool_call_id: op.callId, content: op.output },
    );
  }
  messages.push({ role: 'assistant', content: r.output });
  return messages;
}

export function datasetRow({ record: r, sha, json }) {
  return {
    input: r.input,
    output: { messages: response(r) },
    feature: r.feature,
    session_name: r.name,
    turn: r.ordinal,
    status: r.status,
    origin: r.origin,
    case_id: r.caseId ?? r.name,
    batch: r.batch ?? 'initial',
    turn_id: r.id,
    session_id: r.session,
    model: r.model,
    sample_sha256: sha,
    sample_record: json,
  };
}

export function conversationRows(sample) {
  return [...Map.groupBy(sample, (t) => t.record.session).values()].map((group) => {
    const first = group[0].record;
    const last = group.at(-1).record;
    const features = [...new Set(group.map((t) => t.record.feature))];
    const messages = group.flatMap(({ record: r }) => [
      ...(r.advice ? [{ role: 'system', content: r.advice }] : []),
      { role: 'user', content: r.input },
      ...response(r),
    ]);
    return {
      id: first.session,
      name: first.name,
      input: first.input,
      output: last.output,
      trace: { messages },
      metadata: {
        session_id: first.session,
        parent_session_id: first.parent ?? 'root',
        model: first.model,
        effort: first.effort,
        features: features.join(', '),
        turns: String(group.length),
        errors: String(group.reduce((n, t) => n + t.record.failed, 0)),
        status: last.status,
        turn_ids: group.map((t) => t.record.id).join(', '),
        session_sha256: digest(group.map((t) => t.sha).join('\n')),
      },
      tags: [
        features.length > 1 ? 'mixed' : 'single-feature',
        first.name === 'lead' ? 'orchestrator' : first.origin,
        ...features,
      ],
    };
  });
}

if (import.meta.main) {
  mkdirSync('reports', { recursive: true });
  for (const [label, rows] of [
    ['dataset', turns.map(datasetRow)],
    ['sessions', conversationRows(turns)],
  ]) {
    writeFileSync(
      'reports/' + dataset + '-' + label + '.jsonl',
      rows.map((r) => JSON.stringify(r) + '\n').join(''),
    );
    console.log(label, rows.length, 'Raindrop dataset rows written');
  }
}

// The CSV export packs custom fields into metadata as strings. Compare all
// values after decoding so reordered rows or JSON keys do not affect the check.
export function verifyTables(byTurn, bySession, sample = turns) {
  function index(rows) {
    const entries = new Map(rows.map((r) => [r.id, r]));
    assert.equal(entries.size, rows.length, 'Duplicate Raindrop dataset ID');
    return entries;
  }
  const records = index(byTurn);
  assert.equal(records.size, sample.length, 'Turn row count');
  for (const item of sample) {
    const { turn_id, session_name, input, output, ...metadata } = datasetRow(item);
    const row = records.get(turn_id);
    assert(row, 'Missing turn ' + turn_id);
    assert.equal(row.name, session_name);
    assert.equal(row.input, input);
    assert.deepEqual(JSON.parse(row.output), output);
    const fields = JSON.parse(row.metadata);
    assert.equal(fields.sample_record, item.json, turn_id);
    assert.equal(digest(fields.sample_record), fields.sample_sha256, turn_id);
    assert.deepEqual(fields, { ...metadata, turn: String(metadata.turn) }, turn_id);
  }
  const sessions = index(bySession);
  const expected = conversationRows(sample);
  assert.equal(sessions.size, expected.length, 'Conversation row count');
  let messages = 0;
  for (const { id, name, input, output, trace, metadata, tags } of expected) {
    const row = sessions.get(id);
    assert(row, 'Missing session ' + id);
    assert.equal(row.name, name);
    assert.equal(row.input, input);
    assert.equal(row.output, output);
    const fields = JSON.parse(row.metadata);
    assert.deepEqual(JSON.parse(fields.trace), trace, id);
    assert.deepEqual(JSON.parse(fields.metadata), metadata, id);
    assert.deepEqual(JSON.parse(fields.tags), tags, id);
    messages += trace.messages.length;
  }
  return { datasetTurns: records.size, datasetSessions: sessions.size, datasetMessages: messages };
}
