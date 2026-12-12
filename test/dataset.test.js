import { test } from 'node:test';
import assert from 'node:assert/strict';
import { turns } from '../traces/records.js';
import { datasetRow, conversationRows, verifyTables } from '../traces/dataset.js';
import verified from '../traces/verified.json' with { type: 'json' };

// Raindrop serializes object fields into strings in the exported metadata.
function exportRows(sample) {
  const records = sample.map((item) => {
    const { turn_id, session_name, input, output, ...metadata } = datasetRow(item);
    return {
      id: turn_id,
      name: session_name,
      input,
      output: JSON.stringify(output),
      metadata: JSON.stringify({ ...metadata, turn: String(metadata.turn) }),
    };
  });
  const sessions = conversationRows(sample).map(({ trace, metadata, tags, ...row }) => ({
    ...row,
    metadata: JSON.stringify({
      trace: JSON.stringify(trace),
      tags: JSON.stringify(tags),
      metadata: JSON.stringify(metadata),
    }),
  }));
  return { records, sessions };
}

test('both datasets keep the conversation order and the original tool results', () => {
  const grouped = Map.groupBy(turns, (t) => t.record.session);
  let count = 0;
  for (const session of conversationRows(turns)) {
    const messages = session.trace.messages[Symbol.iterator]();
    const members = grouped.get(session.id);
    assert.equal(session.metadata.turns, String(members.length));
    assert.equal(session.metadata.turn_ids, members.map((t) => t.record.id).join(', '));
    for (const [i, { record: r }] of members.entries()) {
      assert.equal(r.ordinal, i + 1);
      if (r.advice) assert.deepEqual(messages.next().value, { role: 'system', content: r.advice });
      assert.deepEqual(messages.next().value, { role: 'user', content: r.input });
      for (const op of r.tools) {
        const call = messages.next().value;
        assert.equal(call.role, 'assistant');
        assert.equal(call.tool_calls.length, 1);
        const [tool] = call.tool_calls;
        assert.equal(tool.id, op.callId);
        assert.equal(tool.function.name, op.name);
        assert.deepEqual(JSON.parse(tool.function.arguments), { input: op.input });
        assert.deepEqual(messages.next().value, {
          role: 'tool',
          tool_call_id: op.callId,
          content: op.output,
        });
      }
      assert.deepEqual(messages.next().value, { role: 'assistant', content: r.output });
    }
    assert(messages.next().done);
    count += session.trace.messages.length;
  }
  assert.equal(count, verified.datasetMessages);
  const { records, sessions } = exportRows(turns);
  assert.deepEqual(verifyTables(records.reverse(), sessions.reverse()), {
    datasetTurns: verified.turns,
    datasetSessions: verified.sessions,
    datasetMessages: count,
  });
});

test('a missing row, duplicate ID or edited record stops verification', () => {
  const sample = turns.slice(0, 2);
  const { records, sessions } = exportRows(sample);
  assert.throws(() => verifyTables(records.slice(1), sessions, sample), /Turn row count/);
  assert.throws(() => verifyTables([records[0], records[0]], sessions, sample), /Duplicate/);
  assert.throws(() => verifyTables(records, [], sample), /Conversation row count/);
  assert.throws(() => verifyTables(records, [...sessions, sessions[0]], sample), /Duplicate/);
  const fields = JSON.parse(records[0].metadata);
  fields.sample_record += ' ';
  records[0].metadata = JSON.stringify(fields);
  assert.throws(() => verifyTables(records, sessions, sample), { name: 'AssertionError' });
});

test('a reordered tool result fails even if all record hashes still match', () => {
  const sample = turns.slice(0, 2);
  const { records, sessions } = exportRows(sample);
  const fields = JSON.parse(sessions[0].metadata);
  const { messages } = JSON.parse(fields.trace);
  [messages[1], messages[2]] = [messages[2], messages[1]];
  fields.trace = JSON.stringify({ messages });
  sessions[0].metadata = JSON.stringify(fields);
  assert.throws(() => verifyTables(records, sessions, sample), { name: 'AssertionError' });
});
