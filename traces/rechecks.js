import assert from 'node:assert/strict';
import { browserTurn } from './shopper.js';

export function addResults(
  add,
  sol,
  history,
  { previous, sample, checks, featureName, revision, tag, start },
) {
  const baseline = new Map();
  const files = new Set(sample.map((t) => t.file));
  for (const s of history.filter((s) => s.batch === previous)) {
    for (const [i, r] of s.rows.entries())
      if (r.engine && files.has(r.tools[0].input.split(' · ')[0]))
        baseline.set(r.engine + ' ' + r.evidence, {
          id: s.id + '-turn-' + String(i + 1).padStart(2, '0'),
          row: r,
        });
  }
  for (const [n, engine] of ['chromium', 'webkit', 'firefox'].entries()) {
    const rows = sample.filter((t) => t.engine === engine);
    assert.equal(rows.length, baseline.size / 3 + checks.length);
    for (const [file, runs] of Map.groupBy(rows, (t) => t.file)) {
      const suite = file.split('/').at(-1).split('.')[0];
      const review = runs.map((run) => {
        const prior = baseline.get(engine + ' ' + run.title);
        const rule = checks.filter(([prefix]) => run.title.startsWith(prefix));
        assert.equal(rule.length, prior ? 0 : 1, run.title);
        const [, feature, caseId, answer] = prior
          ? ['', featureName, prior.row.caseId, prior.row.output]
          : rule[0];
        const r = browserTurn(run, ['', caseId, feature, engine + ' · ' + run.title, answer]);
        if (prior) {
          r.phase = 'retest';
          r.baselineTurn = prior.id;
        }
        if (r.tools.some((t) => t.expected)) r.failureScope = 'expected';
        r.engine = engine;
        r.testedRevision = revision;
        return r;
      });
      if (suite === 'layout') review.sort((a, b) => a.input.localeCompare(b.input, 'en', { numeric: true }));
      const minute = start + n * 0.25;
      add(
        tag + '-' + engine + '-' + suite,
        minute,
        sol,
        review.map((r, i) => ({ ...r, minute: minute + i * (suite === 'layout' ? 0.25 : 0.6) })),
      );
    }
  }
}
