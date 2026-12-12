// Logical crosswalk for a turn in both products. Keep the first release immutable.
import { project, repo, comparisons, features } from './scenarios.js';

const raindrop = 'https://app.raindrop.ai/events?org=6edf683c&project=' + project;
const criteria = 'http://127.0.0.1:4183/criteria/#/features/' + repo.replace('/', '~') + '~pr-';
const git = 'https://github.com/' + repo + '/pull/';

function traceLinks(links) {
  const rd = (r, title) => '[' + title + '](' + raindrop + '&view=conversations&event=' + r.id + ')';
  const th = (r, title) => '[' + title + '](' + criteria + r.pr + '/traces/' + links.get(r.session) + ')';
  const pr = (r) => '[#' + r.pr + '](' + git + r.pr + ')';
  const both = (r) => rd(r, 'Raindrop') + ' · ' + th(r, 'Thought');
  return { rd, th, pr, both };
}

export function browserIndex(rows, links) {
  const { both, pr } = traceLinks(links);
  const engines = ['chromium', 'webkit', 'firefox'];
  const recorded = rows.filter((r) => r.engine);
  const groups = Map.groupBy(recorded, (r) => r.evidence);
  const total = recorded.flatMap((r) => r.tools.filter((t) => t.name === 'shop_request'));
  const output = [
    '# Serrano browser checks',
    '',
    '[Case index](CASES.md) · [Session index](TRACES.md) · [Measured results](traces/engines.json)',
    '',
    'All ' +
      groups.size +
      ' checks passed in each engine. The ' +
      recorded.length +
      ' results include ' +
      total.length +
      ' API responses. Of these, ' +
      total.filter((op) => op.expected).length +
      ' are deliberate rejections. Each rejection test also checks recovery. A browser result is a measured test on an isolated shop. Each conversation is a synthetic way to group those results.',
    '',
    'Open a Raindrop turn or its matching Thought session. The number in the cell is the turn in that session. Elapsed times are test times, including setup. The browsers ran on different hosts, so the times cannot rank browser speed.',
    '',
    '| Check | Feature and case | Chromium | WebKit | Firefox |',
    '| --- | --- | --- | --- | --- |',
  ];
  for (const [title, group] of [...groups].sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }))) {
    const first = group[0];
    const cells = engines.map((engine) => {
      const r = group.find((t) => t.engine === engine);
      const duration = r.tools[0].output.split(' · ').at(-1);
      const errors = r.tools.filter((t) => t.expected).map((t) => t.output.split(' ')[1]);
      return (
        both(r) + ' · ' + r.ordinal + ' · ' + duration + (errors.length ? ' · ' + errors.join(', ') : '')
      );
    });
    output.push(
      '| ' +
        title.replaceAll('|', ' / ') +
        ' | ' +
        pr(first) +
        ' <code>' +
        first.caseId +
        '</code> | ' +
        cells.join(' | ') +
        ' |',
    );
  }
  return output.join('\n') + '\n';
}

export function caseIndex(rows, links) {
  const { rd, th, pr, both } = traceLinks(links);
  const output = [
    '# Serrano case index',
    '',
    'Each link pair opens the same work. Raindrop groups turns by conversation. Thought groups sessions by pull request. The [session index](TRACES.md) includes every conversation, including the interrupted and mixed sessions. The [browser index](BROWSERS.md) links each measured check in all three browser engines.',
    '',
    '## Reopened findings',
    '',
    '| Finding | Initial report | Change | Checked result |',
    '| --- | --- | --- | --- |',
  ];
  for (const [key, name] of [
    ['two-tabs', 'Two tabs overwrite each other'],
    ['line-order', 'A retry changes the order of the lines'],
  ]) {
    const group = rows.filter((r) => r.caseId === key);
    const original = rows.find((r) => r.id === group[0].relatedTurn);
    const fix = group.find((r) => r.phase === 'repair');
    const check = group.find((r) => r.phase === 'verify');
    output.push(
      '| ' + name + ' | ' + both(original) + ' | ' + pr(fix) + ' · ' + both(fix) + ' | ' + both(check) + ' |',
    );
  }
  output.push(
    '',
    '## Reproducible failures',
    '',
    'The two sides use the same prompt and targeted test. The first copy has one intentional fault. The second uses the corrected code. The [test evidence](traces/evidence.json) records both outcomes. These tests verify each repair. They cannot establish how much a model benefits from the advice.',
    '',
    '| Task | Failure | Failed copy | Corrected copy | Change |',
    '| --- | --- | --- | --- | --- |',
  );
  for (const [task, , , , failure] of comparisons) {
    const [before, after] = rows.filter((r) => r.origin === 'test-replay' && r.replay.task === task);
    output.push(
      '| ' + task + ' | ' + failure + ' | ' + both(before) + ' | ' + both(after) + ' | ' + pr(after) + ' |',
    );
  }
  output.push(
    '',
    '## Paired Sol sessions',
    '',
    'These are first answers to new tasks. The [registered checks and run order](traces/pilot/README.md) were saved before the first request. The orchestrator read each tip from Thought. The agent in the second condition received that tip. All six pairs tied. Test counts include repeats. The sample did not measure an improvement.',
    '',
    '| Case and pair | Original failure | Task alone | Task with guidance | Outcome |',
    '| --- | --- | --- | --- | --- |',
  );
  const trials = rows.filter((r) => r.origin === 'agent-trial');
  for (const [key, pair] of Map.groupBy(trials, (r) => r.replay.task + ' · ' + r.replay.run)) {
    const show = (side) => {
      const r = pair.find((t) => t.replay.side === side);
      return (
        both(r) + ' · [' + r.replay.hiddenPassed + '/' + r.replay.hiddenTotal + '](' + r.replay.file + ')'
      );
    };
    const original = rows.find(
      (r) => r.origin === 'test-replay' && r.replay.side === 'without' && r.replay.task === pair[0].caseId,
    );
    output.push(
      '| ' + key + ' | ' + both(original) + ' | ' + show('without') + ' | ' + show('with') + ' | Tie |',
    );
  }
  output.push(
    '',
    '## Error types in the checkout update',
    '',
    'Filter by <code>batch=checkout-03</code> and <code>failure_scope</code>. A single turn can report more than one failed call. A test can pass after it receives a required rejection.',
    '',
    '| Failure scope | What happened | Turns | Calls with errors | Example |',
    '| --- | --- | ---: | ---: | --- |',
  );
  for (const [label, meaning] of Object.entries({
    product: 'A defect or an incomplete feature',
    test: 'A test setup or expectation failed',
    environment: 'The browser or test worker stopped',
    expected: 'An error response was required for this test',
    injected: 'A separate test copy contains a known fault',
  })) {
    const group = rows.filter((r) => r.batch === 'checkout-03' && r.failureScope === label);
    output.push(
      '| ' +
        label +
        ' | ' +
        meaning +
        ' | ' +
        group.length +
        ' | ' +
        group.reduce((n, r) => n + r.failed, 0) +
        ' | ' +
        both(group[0]) +
        ' |',
    );
  }
  output.push(
    '',
    '## Cases by feature',
    '',
    'Use the case ID in the `case_id` property in either system. The original release uses session names and replay tasks. Each stage links to the first turn of that stage. Open the session to see the remaining turns. An expected rejection is a successful test of an error path.',
    '',
    '| Case ID | Stages in Raindrop | Thought sessions by PR | Turns | Expected errors |',
    '| --- | --- | --- | ---: | ---: |',
  );
  for (const [id, group] of [
    ...Map.groupBy(
      rows.filter((r) => r.caseId),
      (r) => r.caseId,
    ),
  ].sort(([a], [b]) => a.localeCompare(b, 'en'))) {
    const unique = new Map();
    const stages = new Map();
    for (const r of group.toSorted((a, b) => a.timestamp.localeCompare(b.timestamp))) {
      const key = r.pr + '|' + r.session;
      if (!unique.has(key)) unique.set(key, th(r, '#' + r.pr + ' ' + r.name));
      if (!stages.has(r.phase)) stages.set(r.phase, rd(r, r.phase));
    }
    output.push(
      '| `' +
        id +
        '` | ' +
        [...stages.values()].join(' · ') +
        ' | ' +
        [...unique.values()].join(' · ') +
        ' | ' +
        group.length +
        ' | ' +
        group.reduce((n, r) => n + r.expectedErrors, 0) +
        ' |',
    );
  }
  output.push(
    '',
    '## Coverage by pull request',
    '',
    'Each turn belongs to one pull request. Count a shared session once for the project. Include it in each feature that it touched.',
    '',
    '| Pull request | Turns | Sessions | Calls | Calls with errors |',
    '| --- | ---: | ---: | ---: | ---: |',
  );
  for (const key of Object.keys(features)) {
    const group = rows.filter((r) => r.feature === key);
    const ops = group.flatMap((r) => r.tools);
    output.push(
      '| ' +
        pr(group[0]) +
        ' ' +
        key +
        ' | ' +
        group.length +
        ' | ' +
        new Set(group.map((r) => r.session)).size +
        ' | ' +
        ops.length +
        ' | ' +
        ops.filter((t) => t.error).length +
        ' |',
    );
  }
  return output.join('\n') + '\n';
}
