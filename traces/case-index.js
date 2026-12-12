// Logical crosswalk for a turn in both products. Keep the first release immutable.
import { project, repo, comparisons, features } from './scenarios.js';

const raindrop = 'https://app.raindrop.ai/events?org=6edf683c&project=' + project;
const criteria = 'http://127.0.0.1:4183/criteria/#/features/' + repo.replace('/', '~') + '~pr-';
const git = 'https://github.com/' + repo + '/pull/';

export function caseIndex(rows, links) {
  const rd = (r, title) => '[' + title + '](' + raindrop + '&view=conversations&event=' + r.id + ')';
  const th = (r, title) => '[' + title + '](' + criteria + r.pr + '/traces/' + links.get(r.session) + ')';
  const pr = (r) => '[#' + r.pr + '](' + git + r.pr + ')';
  const both = (r) => rd(r, 'Raindrop') + ' · ' + th(r, 'Thought');
  const output = [
    '# Serrano case index',
    '',
    'Each link pair opens the same work. Raindrop groups turns by conversation. Thought groups sessions by pull request. The [session index](TRACES.md) includes every conversation, including the interrupted and mixed sessions.',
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
    const [before, after] = rows.filter((r) => r.replay?.task === task);
    output.push(
      '| ' + task + ' | ' + failure + ' | ' + both(before) + ' | ' + both(after) + ' | ' + pr(after) + ' |',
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
  for (const [id, group] of Map.groupBy(
    rows.filter((r) => r.caseId),
    (r) => r.caseId,
  )) {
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
