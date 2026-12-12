// Use the offline report without a server or access to either trace service.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chromium, firefox, webkit } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { turns } from '../traces/records.js';
import verified from '../traces/verified.json' with { type: 'json' };
import { turnDataset, sessionDataset } from '../traces/case-index.js';

const engine = process.argv[2] ?? 'chromium';
const report = new URL('../reports/serrano-review.html', import.meta.url).href;
const records = turns.map((t) => t.record);
const byId = new Map(turns.map((t) => [t.record.id, t]));
const pairs = [];
for (const r of records) {
  if (r.baselineTurn) pairs.push([r.baselineTurn, r.id]);
  if (r.replay?.side !== 'without') continue;
  const matches = records.filter(
    (t) =>
      t.origin === r.origin &&
      t.input === r.input &&
      t.replay.task === r.replay.task &&
      t.replay.run === r.replay.run &&
      t.replay.side === 'with',
  );
  assert.equal(matches.length, 1);
  pairs.push([r.id, matches[0].id]);
}

async function check(width) {
  const context = await browser.newContext({ viewport: { width, height: 850 } });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('request', (r) => {
    if (!/^(file|blob):/.test(r.url())) errors.push(r.url());
  });
  const click = (name) => page.getByRole('button', { name, exact: true }).click();
  const fits = async () =>
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  const count = async (n) => assert.equal(await page.locator('.entry').count(), n, errors.join(' '));
  async function save(name, ids) {
    const [download] = await Promise.all([page.waitForEvent('download'), click(name)]);
    const content = readFileSync(await download.path(), 'utf8');
    assert.equal(content, ids.map((id) => byId.get(id).json + '\n').join(''));
  }
  await page.goto(report);
  await count(7);
  await fits();
  await page.locator('#pair summary').click();
  assert.deepEqual(await page.locator('#pair h3').allTextContents(), ['Injected fault', 'Repair']);
  await page.locator('.entry').last().click();
  assert.match(await page.locator('#detail').innerText(), /50,300/);
  await click('Missed fault');
  await count(19);
  await page.locator('.entry').nth(7).click();
  await click('Source turn');
  assert.match(await page.locator('#detail').innerText(), /granloas golden 1 kg/);
  await click('Finding · plural-alias');
  await click('Test selection');
  await count(16);
  await page.fill('#search', 'revised');
  await count(4);
  await page.locator('#pair summary').click();
  assert.deepEqual(await page.locator('#pair strong').allTextContents(), [
    '2/4 faults found',
    '3/4 faults found',
  ]);
  assert.equal(await page.locator('#pair li').count(), 10);
  await fits();
  if (width === 1366 || width === 320) {
    const scan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    assert.deepEqual(
      scan.violations.map((v) => [v.id, v.nodes[0].target]),
      [],
    );
  }
  if (width === 1366) {
    const selected = await page
      .locator('#pair [data-turn]')
      .evaluateAll((cells) => cells.map((c) => c.dataset.turn));
    await save('Save both turns', selected);
    await save(
      'Save JSONL',
      records.filter((r) => r.replay?.topic === 'revised').map((r) => r.id),
    );
    await click('All turns');
    await save('Save JSONL', [...byId.keys()]);
    // Visit each measured pair in the rendered list. Check ordering and both destinations.
    const rendered = await page.evaluate((pairs) => {
      const entries = new Map([...document.querySelectorAll('.entry')].map((el) => [el.dataset.id, el]));
      const data = JSON.parse(document.querySelector('#data').textContent);
      const destinations = new Map(data.records.map((r) => [r.id, r.urls]));
      return pairs.map(([, right]) => {
        entries.get(right).click();
        const cells = [...document.querySelectorAll('#pair [data-turn]')];
        return cells.map((cell) => {
          const id = cell.dataset.turn;
          const urls = destinations.get(id);
          const [thought, raindrop] = cell.querySelectorAll('a');
          if (thought.href !== urls.thought || raindrop.href !== urls.raindrop)
            throw Error('Wrong destination for ' + id);
          return id;
        });
      });
    }, pairs);
    assert.deepEqual(rendered, pairs);
  }
  await click('Dataset only');
  await count(verified.datasetOnly);
  assert.equal(await page.locator('#detail a').first().getAttribute('href'), turnDataset);
  await fits();
  await click('Long checkout');
  await count(33);
  await page.locator('#thread > summary').click();
  await page.locator('#thread > section').last().waitFor();
  assert.equal(await page.locator('#thread > section').count(), 33);
  assert.equal(await page.locator('#thread a').getAttribute('href'), sessionDataset);
  await page.locator('#thread section summary').first().click();
  await fits();
  await click('Sol trials');
  await count(12);
  await page.locator('#pair summary').click();
  await fits();
  await click('Other condition');
  await count(verified.turns);
  await click('Retests');
  await count(records.filter((r) => r.baselineTurn).length);
  await page.selectOption('#engine', 'firefox');
  await page.locator('#pair summary').click();
  assert.deepEqual(await page.locator('#pair h3').allTextContents(), ['Earlier run', 'Retest']);
  await fits();
  await click('Earlier run');
  await click('Retest');
  await click('Same case');
  await click('Reset all');
  await page.fill('#search', 'no_such_result_abc');
  await count(0);
  assert(await page.locator('#save').isDisabled());
  await click('Show all turns');
  await count(verified.turns);
  await click('Agent handoffs');
  await click('Open search');
  await click('Orchestrator');
  await count(records.filter((r) => !r.parent).length);
  assert.deepEqual(errors, []);
  await context.close();
  console.log(engine, width, 'passed');
}

const browser = await { chromium, firefox, webkit }[engine].launch();
try {
  for (const width of [1366, 390, 320, 768]) await check(width);
  console.log(pairs.length, 'comparisons checked');
} finally {
  await browser.close();
}
