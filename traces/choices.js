import { turn, cmd, check, edit } from './shopper.js';
import { addResults } from './rechecks.js';
import { later } from './probes/evaluate.js';
import { followupFeatures } from './followup.js';
import sample from './choices.json' with { type: 'json' };

const batch = 'choices-08';
const feature = 'search-choices';
const before = followupFeatures['plural-search'][1];
const revision = '90f6e5998325f9d1d336c29568ccfc40257b3145';
export const choiceFeature = { [feature]: [31, revision] };

export function choiceSessions(session, sol, history) {
  const sessions = [];
  const add = (name, minute, model, rows) => sessions.push(session(name, minute, model, rows, { batch }));
  const idea = later.find((a) => a.number === '15');
  add('power-review', 434.5, sol, [
    {
      ...turn(
        'plural-followup',
        'power-choice',
        'diagnose',
        'Serrano · What happens after a buyer enters the second example in guided reply 15?',
        'Both 14 and 15 tried pwoer. It can mean a 50 g bar or a 500 g granola. No single answer is correct. The old page offered no way to compare the matches.',
        cmd(
          'Compare the Power listings with responses 14 and 15',
          'BPO · Barra Power · 50 g. GPO · Granola Power · 500 g.',
        ),
      ),
      sourceTurn: idea.source.turn,
      testedRevision: before,
    },
    {
      ...turn(
        feature,
        'power-choice',
        'reproduce',
        'Keep the original query and let the buyer choose between similar items within the current filters.',
        'The existing page has no choices for Power, the two half-kilo granolas or the four almonds. The price filter should reduce the granola list to one pack.',
        cmd(
          'playwright test e2e/search-choices.spec.js --browser chromium',
          'All three checks failed on the earlier shop. Expected 2, 1 and 4 choices. Received 0 in each case.',
          true,
        ),
      ),
      minute: 435.1,
      failureScope: 'product',
      testedRevision: before,
    },
    {
      ...turn(
        feature,
        'power-choice',
        'repair',
        'Show each possible pack with a photo and a price or stock label. Leave the order untouched.',
        'The buyer selects a named pack. The search keeps the size and the active filters. Back restores the original text. Only the add button puts the pack in the basket.',
        edit('public/catalog.js', 'Separate a single correction from a list of possible products.'),
        edit('public/app.js', 'Apply the current filters and sort before presenting the choices.'),
        cmd(
          'node --test test/catalog.test.js',
          '13 catalog checks passed. No suggestion guesses a product code.',
        ),
      ),
      minute: 435.75,
      testedRevision: revision,
    },
    {
      ...turn(
        feature,
        'power-choice',
        'verify',
        'Review the choices on small screens. Check for horizontal scrolling and accessibility issues.',
        'The 320 px screen shows both Power products. The 390 px screen identifies the unavailable almond. The 1100 px screen shows the two half-kilo granolas. The automated checks reported no violations on these three screens.',
        check(
          'Chromium · axe-core · 320, 390 and 1100 px',
          'No page errors, document overflow or reported accessibility violations on the three tested pages.',
        ),
      ),
      minute: 436.4,
      testedRevision: revision,
    },
    {
      ...turn(
        feature,
        'power-choice',
        'verify',
        'Compare the deployed shop with the reviewed files. Check the served page through the existing tunnel.',
        'The shop is healthy. The homepage and all three changed assets match the release. The service remains bound to the VPS loopback address.',
        cmd('GET /health', '200 OK · status ok'),
        cmd(
          'Compare /, /catalog.js, /app.js and /style.css with the release',
          'All four files are identical to the deployed revision.',
        ),
      ),
      minute: 437.4,
      testedRevision: revision,
    },
  ]);
  addResults(add, sol, history, {
    previous: 'followup-07',
    sample,
    checks: [
      [
        'ambiguous Power',
        feature,
        'power-choice',
        'Two choices appear. Enter selects the 50 g bar without adding it. Back restores pwoer. The buyer chooses the granola and explicitly adds one pack.',
      ],
      [
        'choices keep',
        feature,
        'choice-filters',
        'The price limit and half-kilo filter leave Golden. A conflicting pack, an unknown code and an impossible weight show no choices.',
      ],
      [
        'four almonds',
        feature,
        'choice-stock',
        'All four almonds show their availability. Filtering for stock removes the sold-out listing and orders the remaining three by price.',
      ],
    ],
    featureName: feature,
    revision,
    tag: 'choices',
    start: 436,
  });
  return sessions;
}
