import { turn, cmd, edit, check } from './shopper.js';
import { addResults } from './rechecks.js';
import sample from './corrections.json' with { type: 'json' };
import plan from './probes/plan.json' with { type: 'json' };

const feature = 'weight-correction';
const batch = 'spelling-06';
export const spellingFeatures = {
  [feature]: [26, 'ac16e02d64e144a6d6e12e7ff4079b3ba293b6a5'],
  'correction-checks': [27, 'dc9793e63d89ed30414d2cba6f7039180e31db85'],
};
const checks = [
  [
    'a suggested spelling',
    feature,
    'recover-weight',
    'A phone search for cranola golden ½ kg offers only Granola Golden 500 g. Back restores the original spelling. Two packs cost 10,600 pesos.',
  ],
  [
    'a spelling correction',
    feature,
    'protect-filter',
    'The active 500 g selection survives invalid weights, bad codes and an ambiguous name. The buyer accepts a correction with the requested weight.',
  ],
  [
    'an adjacent typo',
    feature,
    'protect-bar',
    'The search rejects the 500 g bar. A transposition in barar power x50g offers the real 50 g pack for 1,450 pesos.',
  ],
];
export function correctionSessions(session, sol, history) {
  const sessions = [];
  const add = (name, time, model, rows, extra = {}) =>
    sessions.push(session(name, time, model, rows, { batch, ...extra }));
  const tip = plan.tasks.spelling.direct;
  add(
    'lead',
    414.4,
    'gpt-6.3-astra',
    [
      {
        ...turn(
          feature,
          'recover-weight',
          'coordinate',
          'Serrano · Keep the selected size when a buyer accepts a spelling suggestion.',
          'I resumed the catalog agent with the earlier spelling tip. I kept the browser checks and a catalog-wide review separate.',
          {
            name: 'followup_task',
            input: 'search',
            output: history.find((s) => s.name === 'search').id,
            error: false,
          },
        ),
        origin: 'development-summary',
      },
    ],
    { offset: 11, actual: [] },
  );
  add(
    'search',
    414 + 37 / 60,
    sol,
    [
      {
        ...turn(
          feature,
          'recover-weight',
          'repair',
          'Support a single typo alongside a Spanish pack size. Keep exact codes and ambiguous choices safe.',
          'The correction for cranola golden ½ kg now reads Granola Golden 500 g. Wrong sizes, conflicting tokens and ambiguous names do not offer a change.',
          cmd(
            'node --test test/catalog.test.js',
            '8 passed and 1 failed. No correction was offered for cranola golden ½ kg.',
            true,
          ),
          edit('public/catalog.js', 'Use the existing weight parser and compare only the requested size.'),
          cmd('node --test test/catalog.test.js test/products.test.js', 'All 18 tests passed.'),
        ),
        failureScope: 'product',
        insight: tip.id,
        advice: tip.text,
      },
    ],
    { offset: 5, actual: ['01a26c09-4931-7322-8037-4e3cb8d6ea80'] },
  );
  add('plural-review', 413.5, sol, [
    {
      ...turn(
        feature,
        'recover-weight',
        'reproduce',
        'Serrano · Compare the same typo with and without a size.',
        'The name alone gives a suggestion. Appending 500 g suppresses it, even though the catalog contains that pack.',
        check('cranola golden', 'Granola Golden'),
        check('cranola golden 500g', 'No suggestion', true),
      ),
      failureScope: 'product',
    },
    {
      ...turn(
        feature,
        'recover-weight',
        'verify',
        'Test the correction on a phone and check the bar size.',
        'The three focused Chromium journeys passed. The 50 g and 500 g searches stayed separate.',
        cmd('playwright test e2e/weight-correction.spec.js --browser chromium', '3 tests passed.'),
      ),
      minute: 415.2,
    },
    {
      ...turn(
        feature,
        'plural-swap',
        'diagnose',
        'Try every adjacent swap of different letters inside all product words with at least four letters. Keep the pack in the query.',
        'Of 269 searches, 263 recovered the correct pack. Six failed inside the word castañas because the normalized product name was singular. No wrong product appeared.',
        cmd(
          'node --test test/catalog.test.js',
          '9 passed and 1 failed. Unresolved example: Catsañas de cajú 1 kg.',
          true,
        ),
      ),
      status: 'failed',
      failureScope: 'product',
      minute: 415.8,
    },
    {
      ...turn(
        feature,
        'plural-swap',
        'repair',
        'Check the original Spanish spelling as well as the normalized words.',
        'All 269 adjacent swaps recover the original product and weight. The tests reject input with a conflicting weight.',
        edit('public/catalog.js', 'Compare one-letter edits against the original word and the search terms.'),
        cmd(
          'node --test test/catalog.test.js test/products.test.js',
          '19 tests passed, including all 269 swaps.',
        ),
      ),
      minute: 416,
    },
  ]);
  add('spelling-release', 419.6, sol, [
    turn(
      'correction-checks',
      'spelling-matrix',
      'verify',
      'Serrano · Compare the last release and the spelling update in all three browsers.',
      'The 216 repeated checks produced the same request results. All nine new results passed. Each browser recorded 644 assertions and 149 API responses.',
      cmd('node --test test/browsers.test.js', '4 matrix checks passed.'),
    ),
    turn(
      feature,
      'recover-weight',
      'verify',
      'Confirm that the tested catalog reached the demonstration shop.',
      'The container is healthy. Its catalog script and the tested file have the same SHA-256 digest.',
      check('GET /health', '200 OK'),
      check('GET /catalog.js', 'dc87718b316600068dec419edc4092c6c20f1e48ae713173c607620c6324948e'),
    ),
  ]);
  addResults(add, sol, history, {
    previous: 'wholesale-05',
    sample,
    checks,
    featureName: 'correction-checks',
    revision: spellingFeatures[feature][1],
    tag: 'spell',
    start: 416,
  });
  return sessions;
}
