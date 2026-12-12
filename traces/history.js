import { turn, cmd, edit } from './shopper.js';
import { addResults } from './rechecks.js';
import sample from './reload.json' with { type: 'json' };
import release from './release.json' with { type: 'json' };
import observation from './history.json' with { type: 'json' };

const batch = 'history-09';
const feature = 'choice-history';
const revision = 'f050da3003f4ff9c9bc1ae1ebd9732dcd7618c89';
export const historyFeature = { [feature]: [32, revision] };

export function historySessions(session, sol, history) {
  const sessions = [];
  const add = (name, minute, model, rows) => sessions.push(session(name, minute, model, rows, { batch }));
  const summary = (mode) =>
    observation.order
      .map((index) => observation.table[index])
      .filter((state) => state.mode === mode)
      .map((state) => state.choices)
      .join(', ');
  add('firefox-history', 440.03, sol, [
    {
      ...turn(
        feature,
        'choice-filters',
        'reproduce',
        'Serrano · The filtered choice passed on its own. What happened in the full Firefox run?',
        'The earlier 11 checks all passed. The seventh group of the full run then stopped after a failure. The option was missing after Back and immediate reload. The last group had not run yet.',
        cmd(
          'Firefox · e2e/search-choices.spec.js · line 49',
          'Expected one #search-choices button after reload. Received 0 after 4000 ms. Nine passed and one failed in this group.',
          true,
        ),
      ),
      status: 'failed',
      failureScope: 'test',
      testedRevision: observation.revision,
    },
    {
      ...turn(
        feature,
        'choice-filters',
        'diagnose',
        'Alternate immediate reloads with reloads after the original query and choice are both visible. Keep all other actions the same.',
        'In the first trial the automation reported the restored URL, but the reload reopened the accepted product. It had no option button. This happened on 1 of 20 immediate reloads and 0 of 20 confirmed reloads. The first trial was also a cold start.',
        cmd(
          'node traces/history-check.js · immediate',
          'Option counts in order: ' + summary('immediate'),
          true,
        ),
        cmd('node traces/history-check.js · confirmed', 'Option counts in order: ' + summary('confirmed')),
      ),
      status: 'failed',
      failureScope: 'test',
      minute: 441.35,
      testedRevision: observation.revision,
    },
    {
      ...turn(
        feature,
        'choice-filters',
        'repair',
        'Check Back and reload independently. Do not add a delay or increase the timeout.',
        'The test verifies the original text and the choice after Back. It verifies both again after reload. The shop code is unchanged. Both Chromium and WebKit passed all 79 tests.',
        edit(
          'e2e/search-choices.spec.js',
          'Check the restored text and option before reloading. Check the text again after reload.',
        ),
        cmd(
          'Playwright · Chromium and WebKit',
          '79 passing checks per browser. Both returned the same response sequences.',
        ),
      ),
      minute: 441.85,
      testedRevision: revision,
    },
  ]);
  addResults(add, sol, history, {
    previous: 'choices-08',
    sample,
    checks: [],
    featureName: feature,
    revision,
    tag: 'history',
    start: 443,
  });
  sessions.push(
    session(
      'lead',
      445,
      'gpt-6.3-astra',
      [
        {
          ...turn(
            feature,
            'power-choice',
            'verify',
            'Run the complete shop checks after the two search changes. Compare all three browser engines.',
            'All 237 checks passed. Each browser made 723 assertions and recorded 150 responses. The four expected rejections per browser cover a changed price, a stock conflict, a declined payment and a timeout. The tests do not measure sales.',
            ...release.map((r) =>
              cmd(
                'Playwright · full release · ' + r.engine,
                r.passed +
                  ' passed · ' +
                  r.assertions +
                  ' assertions · ' +
                  r.requests +
                  ' responses · ' +
                  r.expectedErrors.join(', ') +
                  ' · SHA-256 ' +
                  r.signature,
              ),
            ),
          ),
          origin: 'development-summary',
          testedRevision: revision,
        },
      ],
      { batch, offset: 20, actual: [] },
    ),
  );
  return sessions;
}
