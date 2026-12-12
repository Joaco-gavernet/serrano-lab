// Capture only the isolated Playwright suite. Keep browser cookies, headers,
// request bodies, addresses, traces and live customer data out of the fixture.
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import assert from 'node:assert/strict';

export default class BrowserReporter {
  runs = [];
  onTestEnd(test, result) {
    const requests = [];
    for (const text of result.stdout.join('').split('\n')) {
      if (!text.startsWith('{"event":"shop_request"')) continue;
      const { route, status, code, duration_ms } = JSON.parse(text);
      assert(['/api/quote', '/api/orders'].includes(route));
      assert(/^[A-Z_]+$/.test(code));
      requests.push({ route, status, code, duration_ms });
    }
    // Keep descriptive actions, no values entered into forms.
    const steps = result.steps.filter((s) => s.category === 'pw:api' || s.category === 'expect');
    const actions = steps
      .filter((s) => s.category === 'pw:api')
      .map((s) => s.title.split(' ')[0].toLowerCase());
    this.runs.push({
      engine: test.parent.project().use.browserName,
      title: test.title,
      file: 'e2e/' + basename(test.location.file),
      status: result.status,
      durationMs: result.duration,
      assertions: steps.filter((s) => s.category === 'expect').length,
      actions: actions.length,
      requests,
    });
    console.log(result.status, test.title);
  }
  onEnd(result) {
    if (result.status !== 'passed') return;
    this.runs.sort((a, b) => (a.file + a.title).localeCompare(b.file + b.title, 'en'));
    assert(this.runs.length && this.runs.every((t) => t.status === 'passed'));
    mkdirSync('.local', { recursive: true });
    for (const [engine, runs] of Map.groupBy(this.runs, (run) => run.engine)) {
      assert(['chromium', 'webkit', 'firefox'].includes(engine));
      assert.equal(runs.length, new Set(runs.map((run) => run.title)).size);
      const path = '.local/browser-' + engine + '.json';
      writeFileSync(path, JSON.stringify(runs, null, 2) + '\n');
      console.log(
        runs.length + ' checks, ' + runs.flatMap((t) => t.requests).length + ' API results saved to ' + path,
      );
    }
  }
}
