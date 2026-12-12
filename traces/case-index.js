// Logical crosswalk for a turn in both products. Keep the first release immutable.
import { project, repo, comparisons, features } from './scenarios.js';

const raindrop = 'https://app.raindrop.ai/events?org=6edf683c&project=' + project;
const criteria = 'http://127.0.0.1:4183/criteria/';
const git = 'https://github.com/' + repo + '/pull/';

export function destinations(r, links) {
  return {
    raindrop: raindrop + '&view=conversations&event=' + r.id,
    thought: criteria + 'traces/' + links.get(r.session),
    feature: criteria + 'features/' + repo.replace('/', '~') + '~pr-' + r.pr,
    github: git + r.pr,
  };
}

function traceLinks(links) {
  const link = (r, key, title) => '[' + title + '](' + destinations(r, links)[key] + ')';
  const rd = (r, title) => link(r, 'raindrop', title);
  const th = (r, title) => link(r, 'thought', title);
  const pr = (r) => link(r, 'github', '#' + r.pr);
  const both = (r) => rd(r, 'Raindrop') + ' · ' + th(r, 'Thought ' + r.ordinal);
  return { rd, th, pr, both };
}

export function guidanceExample(rows) {
  const task = rows.find((r) => r.insight);
  const replay = rows.filter((r) => r.origin === 'test-replay' && r.replay.task === 'net-saving');
  const trial = rows.find((r) => r.replay?.insight === task.insight);
  const peer = rows.find(
    (r) =>
      r.origin === 'agent-trial' &&
      r.replay.task === trial.replay.task &&
      r.replay.run === trial.replay.run &&
      r.replay.side === 'without',
  );
  return [
    ['Reproduce the error', replay.find((r) => r.replay.side === 'without')],
    ['Check the repair', replay.find((r) => r.replay.side === 'with')],
    ['Test a new task without the tip', peer],
    ['Test the same task with the tip', trial],
    ['Apply the rule to other pack sizes', task],
    [
      'Compare delivery quotes',
      rows.find((r) => r.origin === 'price-check' && r.input.includes('ship without')),
    ],
    ['Check the final receipt', rows.find((r) => r.caseId === 'partial-swap' && r.engine === 'firefox')],
  ];
}

export function browserIndex(rows, links) {
  const { both, pr, rd } = traceLinks(links);
  const engines = ['chromium', 'webkit', 'firefox'];
  const recorded = rows.filter((r) => r.engine);
  const byId = new Map(recorded.map((r) => [r.id, r]));
  const total = recorded.flatMap((r) => r.tools.filter((t) => t.name === 'shop_request'));
  const output = [
    '# Serrano browser checks',
    '',
    '[Case index](CASES.md) · [Session index](TRACES.md) · [First 32 browser checks](traces/browser.json)',
    '',
    'The two releases below include ' +
      recorded.length +
      ' test runs and ' +
      total.length +
      ' API responses. ' +
      total.filter((op) => op.expected).length +
      ' rejections were required. Each test also checks recovery. Each result is a measured test on an isolated shop. The conversations group the results in synthetic sessions.',
    '',
    'Open a Raindrop turn or its matching Thought session. The number in the cell is the turn in that session. Elapsed times include setup. The browsers ran on different hosts, so the times cannot rank browser speed. Each repeat links to its earlier Chromium result.',
  ];
  for (const [batch, name, source] of [
    ['wholesale-05', 'Wholesale update', 'wholesale'],
    ['checkout-03', 'Checkout update', 'engines'],
  ]) {
    const results = recorded.filter((r) => r.batch === batch);
    const groups = Map.groupBy(results, (r) => r.evidence);
    output.push(
      '',
      '## ' + name,
      '',
      'All ' +
        groups.size +
        ' checks passed in each engine. [Measured results](traces/' +
        source +
        '.json) · <code>' +
        batch +
        '</code>',
      '',
      '| Check | Feature and case | Chromium | WebKit | Firefox |',
      '| --- | --- | --- | --- | --- |',
    );
    for (const [title, group] of [...groups].sort(([a], [b]) =>
      a.localeCompare(b, 'en', { numeric: true }),
    )) {
      const first = group.find((t) => t.engine === 'chromium');
      const prior = first.baselineTurn ? ' · ' + rd(byId.get(first.baselineTurn), 'Earlier run') : '';
      const cells = engines.map((engine) => {
        const r = group.find((t) => t.engine === engine);
        const duration = r.tools[0].output.split(' · ').at(-1);
        const errors = r.tools.filter((t) => t.expected).map((t) => t.output.split(' ')[1]);
        return both(r) + ' · ' + duration + (errors.length ? ' · ' + errors.join(', ') : '');
      });
      output.push(
        '| ' +
          title.replaceAll('|', ' / ') +
          ' | ' +
          pr(first) +
          ' <code>' +
          first.caseId +
          '</code>' +
          prior +
          ' | ' +
          cells.join(' | ') +
          ' |',
      );
    }
  }
  return output.join('\n') + '\n';
}

export function caseIndex(rows, links) {
  const { rd, th, pr, both } = traceLinks(links);
  const output = [
    '# Serrano case index',
    '',
    'Each link pair opens the same work. Raindrop groups turns by conversation. Thought opens the session. The number after Thought is the turn to inspect. The [feature links](TRACES.md) group sessions by pull request. The [session index](TRACES.md) includes every conversation, including the interrupted and mixed sessions. The [browser index](BROWSERS.md) links each measured check in all three browser engines.',
    '',
    '## Applying earlier guidance',
    '',
    'An extra pack can cancel a delivery fee. The total can still rise. The same rule applies when exchanging two smaller packs for a larger one.',
    '',
    '> ' + rows.find((r) => r.insight).advice,
    '',
    '| Step | Feature | Work in both systems |',
    '| --- | --- | --- |',
    ...guidanceExample(rows).map(([label, r]) => '| ' + label + ' | ' + pr(r) + ' | ' + both(r) + ' |'),
    '',
    'The paired sessions tied. They cannot establish that the tip improved the agent. In the new feature, [95,418 price calculations](traces/pack-checks.json) covered 14,784 carts. A partial exchange gave the best savings in 26 carts. Five carts had no saving and showed no exchange. [Try a partial exchange](http://127.0.0.1:4184/#lista=G05:6,NXL:1) with delivery to 1900 and no coupon. The total goes from $51,500 to $50,300.',
    '',
    '## Agent handoffs',
    '',
    'The main Astra session started three product agents and twelve independent trials. The same session resumed the three product agents for later changes. These are summaries of the work. Each Sol trial keeps the public answer.',
    '',
    '| Assignment | Start in the main session | Child session | Result in the main session |',
    '| --- | --- | --- | --- |',
  ];
  const lead = rows.filter((r) => !r.parent);
  for (const dispatch of lead) {
    for (const op of dispatch.tools.filter((t) => t.name === 'spawn_agent')) {
      const child = rows.find((r) => r.session === op.child);
      const stop = lead.find((r) => r.tools.some((t) => t.child === op.child && t.name === 'wait_agent'));
      output.push(
        '| ' +
          op.input +
          ' | ' +
          both(dispatch) +
          ' | ' +
          child.name +
          ' · ' +
          both(child) +
          ' | ' +
          both(stop) +
          ' |',
      );
    }
  }
  output.push(
    '',
    '## Reopened findings',
    '',
    '| Finding | Initial report | Change | Checked result |',
    '| --- | --- | --- | --- |',
  );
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
    '## Error types in the checkout and wholesale updates',
    '',
    'Use <code>failure_scope</code> with <code>checkout-03</code> or <code>wholesale-05</code>. A single turn can report more than one failed call. A test can pass after it receives a required rejection.',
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
    const group = rows.filter((r) => r.failureScope === label);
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
