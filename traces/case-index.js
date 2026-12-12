// Logical crosswalk for a turn in both products. Keep the first release immutable.
import { project, repo, comparisons, features } from './scenarios.js';
import delivery from './raindrop.json' with { type: 'json' };

const scope = '?org=' + delivery.organization + '&project=' + project;
const raindrop = 'https://app.raindrop.ai/events' + scope;
const datasets = 'https://app.raindrop.ai/datasets' + scope + '&dataset=';
export const turnDataset = datasets + delivery.turnDataset;
export const sessionDataset = datasets + delivery.sessionDataset;
const datasetOnly = new Set(delivery.datasetOnly);
const criteria = 'http://127.0.0.1:4183/criteria/';
const git = 'https://github.com/' + repo + '/pull/';

export function destinations(r, links) {
  return {
    datasetOnly: datasetOnly.has(r.id),
    raindrop: datasetOnly.has(r.id) ? turnDataset : raindrop + '&view=conversations&event=' + r.id,
    thought: criteria + 'traces/' + links.get(r.session),
    feature: criteria + 'features/' + repo.replace('/', '~') + '~pr-' + r.pr,
    github: git + r.pr,
  };
}

function traceLinks(links) {
  const link = (r, key, title) => '[' + title + '](' + destinations(r, links)[key] + ')';
  const rd = (r, title) =>
    datasetOnly.has(r.id)
      ? '[' + title + ' · dataset](' + turnDataset + ' "Row ' + r.id + '")'
      : link(r, 'raindrop', title);
  const th = (r, title) => link(r, 'thought', title);
  const pr = (r) => link(r, 'github', '#' + r.pr);
  const both = (r) => rd(r, 'Raindrop') + ' · ' + th(r, 'Thought ' + r.ordinal);
  return { rd, th, pr, both };
}

export function datasetNote(rows) {
  const count = (n) => n.toLocaleString('en-US');
  return (
    'Thought and the [Raindrop turn dataset](' +
    turnDataset +
    ') contain all ' +
    count(rows.length) +
    ' turns. The [conversation dataset](' +
    sessionDataset +
    ') contains ' +
    count(new Set(rows.map((r) => r.session)).size) +
    ' conversations in `metadata.trace`. ' +
    'Raindrop Events contains ' +
    count(rows.length - datasetOnly.size) +
    ' turns. For the other ' +
    datasetOnly.size +
    ', use the row ID in the dataset link title or the [ID list](traces/raindrop.json).'
  );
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

export function missedFault(rows) {
  const find = (name, phase) => rows.find((r) => r.name === name && r.phase === phase);
  const proposal = (number) => rows.find((r) => r.origin === 'agent-probe' && r.replay.number === number);
  const firefox = (id) => rows.find((r) => r.caseId === id && r.engine === 'firefox');
  return [
    ['Find six missed spellings', find('plural-review', 'diagnose')],
    ['Repair the label comparison', find('plural-review', 'repair')],
    ['Review a guided spelling test', proposal('06')],
    [
      'Identify the fault all four missed',
      rows.find((r) => r.name === 'probe-review' && r.failureScope === 'coverage'),
    ],
    ['Revise the testing tip', find('probe-review', 'repair')],
    ['Read the first new plural example', proposal('14')],
    ['Check the independent repeat', proposal('15')],
    ['Reproduce the new failure', find('plural-recovery', 'reproduce')],
    [
      'Expand the test to 93 searches',
      rows.find((r) => r.caseId === 'plural-alias' && r.phase === 'diagnose'),
    ],
    ['Fix the shared spelling list', find('plural-recovery', 'repair')],
    ['Check the 1 kg basket', firefox('plural-alias')],
    ['Check the second input, pwoer', find('power-review', 'diagnose')],
    ['See three tests fail without choices', find('power-review', 'reproduce')],
    ['Show both products with prices', find('power-review', 'repair')],
    ['Try the bar and the granola', firefox('power-choice')],
    ['Find a failed reload', find('firefox-history', 'reproduce')],
    ['Compare the two reload sequences', find('firefox-history', 'diagnose')],
    ['Check each action separately', find('firefox-history', 'repair')],
    ['Verify the full release', rows.find((r) => !r.parent && r.caseId === 'power-choice')],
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
    'The releases below include ' +
      recorded.length +
      ' test runs and ' +
      total.length +
      ' API responses. ' +
      total.filter((op) => op.expected).length +
      ' rejections were required. Each test also checks recovery. Each result is a measured test on an isolated shop. The conversations group the results in synthetic sessions.',
    '',
    datasetNote(rows),
    '',
    'Open a Raindrop turn or its matching Thought session. The number in the cell is the turn in that session. Elapsed times include setup. The browsers ran on different hosts, so the times cannot rank browser speed. Each repeat links to its earlier Chromium result.',
  ];
  for (const [batch, name, source] of [
    ['history-09', 'Back and reload', 'reload'],
    ['choices-08', 'Choices for similar products', 'choices'],
    ['followup-07', 'Plural search', 'focus'],
    ['spelling-06', 'Spelling update', 'corrections'],
    ['wholesale-05', 'Wholesale update', 'wholesale'],
    ['checkout-03', 'Checkout update', 'engines'],
  ]) {
    const results = recorded.filter((r) => r.batch === batch);
    if (!results.length) continue;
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
    datasetNote(rows),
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
    '## A missed spelling test',
    '',
    'The four original spelling sessions missed a fault in the word `castañas`. A revised tip led two guided sessions to try typos in `granolas`. The original fault still escaped detection. The new examples revealed a different problem in the shop. The two results are recorded separately.',
    '',
    '| Step | Feature | Work in both systems |',
    '| --- | --- | --- |',
    ...missedFault(rows).map(([label, r]) => '| ' + label + ' | ' + pr(r) + ' | ' + both(r) + ' |'),
    '',
    'Try [a misspelled plural with a pack size](http://127.0.0.1:4184/?q=granloas+golden+1+kg) and [two products with similar names](http://127.0.0.1:4184/?q=pwoer). The second query preserves both choices. The [final checks](traces/release.json) summarize a separate full run. The individual search tests are in the [browser index](BROWSERS.md).',
    '',
    '## Agent handoffs',
    '',
    'The main Astra session started three product agents, twelve sessions that wrote code and ' +
      rows.filter((r) => r.origin === 'agent-probe').length +
      ' sessions that chose test inputs. Each trial keeps the public answer. The first three agents also resumed work in their original sessions.',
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
    '## Choosing test inputs',
    '',
    'Each Sol agent proposed five inputs. Its score counts the distinct faults that the inputs exposed in four isolated copies. The [plan and results](traces/probes/README.md) keep the first study separate from any targeted repeats. The [guide](docs/SEARCH.md) records what the original spelling sessions missed.',
    '',
    '| Task and pair | Task alone | Task and tip | Change in detections |',
    '| --- | --- | --- | ---: |',
  );
  const probes = rows.filter((r) => r.origin === 'agent-probe');
  for (const [key, pair] of Map.groupBy(probes, (r) => r.replay.task + ' · ' + r.replay.run)) {
    const plain = pair.find((r) => r.replay.side === 'without');
    const guided = pair.find((r) => r.replay.side === 'with');
    const show = (r) => both(r) + ' · [' + r.replay.hiddenPassed + '/4](' + r.replay.file + ')';
    const gain = guided.replay.hiddenPassed - plain.replay.hiddenPassed;
    output.push(
      '| ' + key + ' | ' + show(plain) + ' | ' + show(guided) + ' | ' + (gain > 0 ? '+' : '') + gain + ' |',
    );
  }
  output.push(
    '',
    '## Error types',
    '',
    'Use <code>failure_scope</code> starting with the checkout update. One turn can report more than one failed call. A test can pass after a required rejection. A coverage error means the proposed inputs missed at least one known fault.',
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
    coverage: 'A known fault escaped the proposed tests',
  })) {
    const group = rows.filter((r) => r.failureScope === label);
    if (!group.length) continue;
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
    if (!group.length) continue;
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
