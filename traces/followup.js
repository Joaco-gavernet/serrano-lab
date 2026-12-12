import { turn, cmd, edit } from './shopper.js';
import { addResults } from './rechecks.js';
import { probeSession, dispatch } from './probes/sessions.js';
import { later } from './probes/evaluate.js';
import scores from './probes/followup-results.json' with { type: 'json' };
import revision from './probes/revision.json' with { type: 'json' };
import followup from './probes/followup.json' with { type: 'json' };
import plan from './probes/plan.json' with { type: 'json' };
import sample from './focus.json' with { type: 'json' };

const batch = 'followup-07';
const trial = 'plural-followup';
const shop = 'plural-search';
export const followupFeatures = {
  [trial]: [29, '974f240b9626c6e220ba1b00ac3dbc73fdb027d3'],
  [shop]: [30, '78ff639cb2812bc2cc692ff9375a3b4015d109a5'],
};

export function followupSessions(session, sol, history) {
  const rounds = [...Map.groupBy(later, (a) => a.wave)].map(([wave, group]) => dispatch(trial, wave, group));
  rounds.push({
    ...turn(
      trial,
      'probe-selection',
      'evaluate',
      'Did the revised tip expose the missed plural fault in both independent pairs?',
      'All four sessions still missed the registered castañas fault. Both guided sessions caught the ambiguity in pwoer. They also supplied two new plural examples. Test those against the shop and keep the registered scores unchanged.',
      cmd(
        'node traces/probes/evaluate.js --follow-up',
        'Answers 13 to 16 detected 2, 3, 3 and 2 of four faults. None detected the plural fault.',
      ),
    ),
    origin: 'development-summary',
    minute: 426.4,
  });
  const sessions = [
    session('lead', rounds[0].minute, 'gpt-6.3-astra', rounds, { batch, offset: 17, actual: [] }),
    ...later.map((a, i) =>
      probeSession(session, sol, {
        ...a,
        feature: trial,
        batch,
        run: a.wave,
        score: scores[i],
        guide: { text: revision.text, id: followup.insight },
      }),
    ),
  ];
  const add = (name, minute, model, rows) => sessions.push(session(name, minute, model, rows, { batch }));
  const failures = later
    .filter((a) => a.side === 'with')
    .map((a, i) => {
      const query = JSON.parse(a.reply)[0];
      return {
        ...turn(
          shop,
          'plural-alias',
          'reproduce',
          'Can a buyer find the same kilo using “' + query + '”?',
          'No product or suggestion appeared. The correctly spelled plural finds exactly G10. The spelling correction loses that plural form.',
          cmd(
            'selectProducts and suggestSearch · ' + query,
            'Exact matches: 0. Expected Granola Golden 1 kg. Received null.',
            true,
          ),
        ),
        status: 'failed',
        failureScope: 'product',
        testedRevision: plan.revision,
        sourceTurn: a.source.turn,
        minute: 427 + i * 0.35,
      };
    });
  add('plural-recovery', 426.75, sol, [
    {
      ...turn(
        trial,
        'probe-spelling',
        'diagnose',
        'Serrano · Compare the original scoring rule to the two new proposals.',
        'The fixed evaluation removes the old castañas handling in a separate copy. Neither copy handles a swap in granolas. Both produce null. A test can expose a real issue even when it earns no extra point.',
        cmd(
          'Compare replies 14 and 15 with the registered shop',
          'The first input in each reply has a transposition inside granolas and asks for the 1 kg pack.',
        ),
      ),
      testedRevision: plan.revision,
    },
    ...failures,
    {
      ...turn(
        shop,
        'plural-alias',
        'diagnose',
        'How often does a single swap inside a known alias lose the requested item?',
        '77 of 93 cases failed before the change. Normalization needs an exact match. Spelling correction only compared the words on the label and the normalized forms.',
        cmd(
          'node --test test/catalog.test.js',
          '10 passed, 2 failed. The new alias check missed 77 of 93.',
          true,
        ),
      ),
      minute: 431.55,
      status: 'failed',
      failureScope: 'product',
      testedRevision: plan.revision,
    },
    {
      ...turn(
        shop,
        'plural-alias',
        'repair',
        'Share the accepted plural and cashew spellings across exact filtering and correction. Preserve the requested weight.',
        'Both searches now offer Granola Golden 1 kg. All 93 alias swaps and 269 label swaps return the correct product. There is no single suggestion for pwoer or granloas 500 g.',
        edit('public/catalog.js', 'Use the same vocabulary for filtering and the one-edit comparison.'),
        cmd(
          'node --test test/catalog.test.js',
          '12 passed. The two new examples resolve to G10 after acceptance.',
        ),
      ),
      minute: 431.85,
      testedRevision: followupFeatures[shop][1],
    },
    {
      ...turn(
        shop,
        'plural-alias',
        'verify',
        'Check the three browser results, including selection by keyboard on a phone.',
        'All 24 searches passed. Each browser made 111 assertions and checked four quote results. Seven journeys per browser repeat the earlier revision. The new journey ends with one kilo at 10,000 pesos.',
        cmd(
          'node --test test/browsers.test.js',
          'All six comparisons passed. The 21 repeated checks preserved the same response sequences.',
        ),
      ),
      minute: 434.65,
      testedRevision: followupFeatures[shop][1],
    },
  ]);
  addResults(add, sol, history, {
    previous: 'spelling-06',
    sample,
    checks: [
      [
        'two guided plural',
        shop,
        'plural-alias',
        'Neither ambiguous query selects a product. Both submitted plural examples offer the correct kilo. After explicit acceptance and one add, the basket shows 1 kg for 10,000 pesos.',
      ],
    ],
    featureName: shop,
    revision: followupFeatures[shop][1],
    tag: 'plural',
    start: 432,
  });
  return sessions;
}
