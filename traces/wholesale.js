import assert from 'node:assert/strict';
import { browserTurn, turn, cmd, edit, check, inspect } from './shopper.js';
import sample from './wholesale.json' with { type: 'json' };
import sweep from './pack-checks.json' with { type: 'json' };
import pilot from './pilot/tasks.json' with { type: 'json' };

const batch = 'wholesale-05';
export const wholesaleFeatures = {
  'weight-queries': [21, '7f31ab818b037f230557814595e3f7e5ac11444c'],
  'bulk-quantity': [22, 'd67ab007f3e4b417e5f5d5e8e601cb24dc63f05f'],
  'same-weight': [23, '64ae767f2b797be14af87a3a1b4a811ed600ae1b'],
  'list-links': [24, 'bf9445822c5fc3fe5d18d1924731460211b20769'],
  'wholesale-checks': [25, '773fc1758816f6de89b4fb69e06e0d107190306c'],
};
const checks = [
  [
    'Spanish fractions',
    'weight-queries',
    'fractional-weight',
    'Decimal commas, halves, grams and exact product codes agree. The Golden 500 g pack costs 5,300 pesos. Two cost 10,600. A mismatched code and size returns no product.',
  ],
  [
    'a fee cancels',
    'same-weight',
    'fee-reversal',
    'Six half kilos and a cashew pack qualify at 50,000. A swap would restore the delivery fee. With a coupon the fee already applies. The optional swap reduces 48,500 to 46,880.',
  ],
  [
    'a partial exchange',
    'same-weight',
    'partial-swap',
    'Exchange four half kilos out of six for two kilos. The order still includes two small bags and the walnut pack. The buyer sees a 50,300 receipt with free delivery.',
  ],
  [
    'an optional pack',
    'same-weight',
    'reverse-swap',
    'Five small bags cost 26,500. Switching four bags to two kilos gives 25,300. The keyboard undo restores all five small packs.',
  ],
  [
    'a quantity edit',
    'bulk-quantity',
    'concurrent-edit',
    'Tab A wants six packs. Tab B changed the order to two before the save. Both tabs keep two packs with a total of 43,000.',
  ],
  [
    'edit a wholesale',
    'bulk-quantity',
    'quantity-entry',
    'The keyboard changes one almond bag to twelve. Cart, product controls, reload and the 258,000 total agree.',
  ],
  [
    'invalid whole',
    'bulk-quantity',
    'quantity-validation',
    'Reject zero, negatives, a fraction, exponent notation, excess stock and a blank. Escape restores the single pack on a 320 px phone. An automated accessibility scan passed.',
  ],
  [
    'a missing receipt',
    'list-links',
    'recovery-priority',
    'A new list cannot replace an unresolved order. Reuse one request key, recover the 18,200 receipt, then preview the pistachio list. The original order deducted a single cashew pack.',
  ],
  [
    'a receipt link',
    'list-links',
    'denied-clipboard',
    'The simulated browser refuses clipboard access. The complete link with two almond packs and a cashew pack remains selected. Escape restores the 61,200 receipt.',
  ],
  [
    'a shared wholesale',
    'list-links',
    'list-privacy',
    'Only PIS:1 is in the link. A separate buyer sees the current price of 38,900, an empty postal code and no coupon. The order stays empty until the buyer agrees.',
  ],
  [
    'a valid shared',
    'list-links',
    'offline-preview',
    'The first product request failed. Retrying restores two Golden 500 g packs in a preview. The 10,600 order requires explicit acceptance.',
  ],
  [
    'invalid and duplicate',
    'list-links',
    'draft-conflict',
    'A duplicate code and a second valid list both leave the unsaved draft intact. Seven bars total 10,150.',
  ],
  [
    'unavailable packs',
    'list-links',
    'shared-stock',
    'An unavailable line prevents additions to an existing cart. Correcting the list gives one pistachio and one cashew pack for 57,100.',
  ],
];

function addResults(add, sol, history) {
  const baseline = new Map();
  for (const s of history.filter((s) => s.batch === 'checkout-03')) {
    for (const [i, r] of s.rows.entries())
      if (r.engine)
        baseline.set(r.engine + ' ' + r.evidence, {
          id: s.id + '-turn-' + String(i + 1).padStart(2, '0'),
          row: r,
        });
  }
  for (const [n, engine] of ['chromium', 'webkit', 'firefox'].entries()) {
    const rows = sample.filter((t) => t.engine === engine);
    assert.equal(rows.length, 72);
    for (const [file, runs] of Map.groupBy(rows, (t) => t.file)) {
      const suite = file.split('/').at(-1).split('.')[0];
      const review = runs.map((run) => {
        const prior = baseline.get(engine + ' ' + run.title);
        const rule = checks.filter(([prefix]) => run.title.startsWith(prefix));
        assert.equal(rule.length, prior ? 0 : 1, run.title);
        const [, feature, caseId, answer] = prior
          ? ['', 'wholesale-checks', prior.row.caseId, prior.row.output]
          : rule[0];
        const r = browserTurn(run, ['', caseId, feature, engine + ' · ' + run.title, answer]);
        if (prior) {
          r.phase = 'retest';
          r.baselineTurn = prior.id;
        }
        r.engine = engine;
        r.testedRevision = wholesaleFeatures['list-links'][1];
        return r;
      });
      if (suite === 'layout') review.sort((a, b) => a.input.localeCompare(b.input, 'en', { numeric: true }));
      const minute = 392 + n * 0.25;
      add(
        'bulk-' + engine + '-' + suite,
        minute,
        sol,
        review.map((r, i) => ({ ...r, minute: minute + i * (suite === 'layout' ? 0.25 : 0.6) })),
      );
    }
  }
}

export function wholesaleSessions(session, sol, terra, identities, history) {
  const results = [];
  const add = (name, minute, model, rows, extra = {}) =>
    results.push(session(name, minute, model, rows, { batch, ...extra }));
  const resume = (name, time, model, id, row) =>
    add(name, time / 60, model, [row], { offset: 4, actual: [id] });
  const tip = pilot.find((t) => t.source === 'net-saving');
  add(
    'lead',
    381,
    'gpt-6.3-astra',
    [
      {
        ...turn(
          'same-weight',
          'transfer-saving',
          'coordinate',
          'Serrano · Test whether an earlier shipping rule transfers to different package sizes. Improve ordering for wholesale buyers.',
          'I resumed the three existing sessions. Search handles weight expressions. Storage protects quantity edits from another tab. Pricing checks package exchanges after coupons and delivery.',
          ...['search', 'storage', 'pricing'].map((name) => ({
            name: 'followup_task',
            input: name,
            output: identities[name][0],
            error: false,
          })),
        ),
        origin: 'development-summary',
      },
    ],
    { offset: 10, actual: [] },
  );
  resume(
    'search',
    22877,
    sol,
    '01a26bea-c078-7603-a9da-bc6dfa52900e',
    turn(
      'weight-queries',
      'fractional-weight',
      'repair',
      'Match Spanish weight expressions to the actual pack size without widening an unsupported query.',
      'I converted each requested weight to grams. Half a kilo returns the two 500 g packs. A 50 g query returns the bar alone.',
      cmd(
        'node --test test/catalog.test.js',
        'Seven passed, one failed. granola 0,5 kg returned [] instead of GPO and G05.',
        true,
      ),
      edit('public/catalog.js', 'Normalize decimal commas, fractions, grams and kilo expressions.'),
      cmd('node --test test/catalog.test.js test/products.test.js', '17 passed.'),
    ),
  );
  resume(
    'storage',
    22883,
    terra,
    '01a26bea-d4f8-7723-a307-ac119d01039a',
    turn(
      'bulk-quantity',
      'concurrent-edit',
      'repair',
      'Allow a buyer to replace a quantity while keeping a later edit from another tab.',
      'Read the latest quantity under the cart lock. Save only if it still matches the quantity the editor opened with. Reject invalid values and pending purchases.',
      cmd('node --test test/quantity.test.js', 'Three failed. setQuantity is not a function.', true),
      edit(
        'public/cart-state.js',
        'Compare the expected line with the latest stored quantity before replacing it.',
      ),
      cmd('node --test test/quantity.test.js test/cart-state.test.js', 'Six passed.'),
    ),
  );
  resume('pricing', 22892, sol, '01a26bea-f9a9-7013-a7ff-685bb466f62b', {
    ...turn(
      'same-weight',
      'partial-swap',
      'repair',
      'Check pairs of Golden halves against kilo bags. Apply the earlier net savings rule to the full charge.',
      'Trying only the largest swap missed a smaller saving. I compared each available pair count and kept the one with the largest positive reduction.',
      cmd(
        'node --test test/terms.test.js',
        'Eight passed, one failed. Got null instead of three pairs saving 1,800 pesos.',
        true,
      ),
      edit(
        'public/terms.js',
        'Include existing kilo packs, the minimum, coupons, available stock and shipping.',
      ),
      cmd('node --test test/terms.test.js test/checkout.test.js', '17 passed.'),
    ),
    advice: tip.guidance,
    insight: tip.insight,
  });
  add('wholesale-search', 383, sol, [
    turn(
      'weight-queries',
      'fractional-weight',
      'reproduce',
      'Probá granola x 500 gr y barra 0,5kg. ¿El peso identifica bien el producto?',
      'La primera búsqueda no encontró las dos granolas. La segunda mostró granolas porque comparten la categoría con las barras.',
      cmd(
        'node --test test/catalog.test.js',
        'Six passed, two failed. Unrecognized x 500 gr and unrelated results for barra 0,5kg.',
        true,
      ),
    ),
    turn(
      'weight-queries',
      'fractional-weight',
      'diagnose',
      'Check for a product family that hides a wrong match.',
      'The category Granolas y barras was indexed as two interchangeable product names. Keep the whole category searchable, but require an individual name when a buyer asks for a bar.',
      inspect('public/catalog.js', 'All name and category tokens were in the same set.'),
    ),
    turn(
      'weight-queries',
      'fractional-weight',
      'repair',
      'Support ½, medio kilo, 1/2 kg, x500g, gramos and exact codes with a weight.',
      'The parser checks all weights before accepting a code. G05 500 g works and G10 500 g cannot match.',
      edit('public/catalog.js', 'Convert to grams and preserve the exact query in navigation history.'),
      cmd('node --test test/catalog.test.js test/products.test.js', '17 passed.'),
    ),
    {
      ...turn(
        'wholesale-checks',
        'browser-path',
        'reproduce',
        'Can the local default browser command run the new checks in both engines?',
        'The WebKit runner looked in the default cache. This copy is installed in the isolated test directory, so none of its page assertions ran.',
        cmd(
          'playwright test e2e/discovery.spec.js e2e/catalog.spec.js --browser=chromium --browser=webkit',
          'Twelve launches failed. WebKit executable missing at the default path.',
          true,
        ),
      ),
      failureScope: 'environment',
    },
    turn(
      'wholesale-checks',
      'browser-path',
      'verify',
      'Run the same checks with each installed browser.',
      'Chromium and WebKit each passed the twelve catalog and discovery checks.',
      cmd(
        'playwright test e2e/discovery.spec.js e2e/catalog.spec.js',
        'Chromium 12 passed. WebKit 12 passed.',
      ),
    ),
    turn(
      'bulk-quantity',
      'quantity-entry',
      'coordinate',
      'After a buyer finds the pack, can they order twelve bags without pressing plus eleven times?',
      'The detail view accepts a custom quantity. The cart still needs a direct editor and a clear way to cancel.',
      inspect('public/ui.js', 'The center of the cart stepper is a number without a control.'),
    ),
  ]);
  add('bulk-editor', 385, terra, [
    turn(
      'bulk-quantity',
      'quantity-entry',
      'reproduce',
      'Edit an almond line from the cart with the keyboard.',
      'The tests could not open the quantity control. This happened before the editor was connected.',
      cmd(
        'playwright test e2e/quantity.spec.js',
        'Three checks failed while looking for the quantity button.',
        true,
      ),
    ),
    turn(
      'bulk-quantity',
      'quantity-validation',
      'repair',
      'Show the pack, stock limit and line value before saving.',
      'The number opens a small dialog. The input selects the old quantity. Enter saves a valid whole number and Escape cancels.',
      edit(
        'public/checkout.js',
        'Use the observed quantity as the expected value. Return focus to the edited control.',
      ),
    ),
    turn(
      'bulk-quantity',
      'concurrent-edit',
      'verify',
      'Start editing one pack to six. Another tab adds a second pack before the edit is saved.',
      'Both tabs keep two packs and a total of 43,000. The older edit shows a warning.',
      check('Chromium and WebKit, two live tabs', 'Both reject the stale replacement.'),
    ),
    turn(
      'same-weight',
      'stale-offer',
      'reproduce',
      'Does the quantity guard also protect a suggested package exchange?',
      'A change to a different line could move the order across the free delivery threshold. The earlier offer still applied.',
      cmd(
        'node --test test/quantity.test.js',
        'Three passed, one failed. Stale offer returned true instead of false.',
        true,
      ),
    ),
    turn(
      'same-weight',
      'stale-offer',
      'repair',
      'Require the complete cart to match before the exchange or its undo.',
      'Compare all lines in SKU order after taking the browser lock. Exchange both sizes in one operation. Decline a stale undo.',
      edit('public/cart-state.js', 'Compare the latest cart with the one used to calculate the offer.'),
      cmd('node --test test/quantity.test.js test/checkout.test.js test/terms.test.js', '21 passed.'),
    ),
  ]);
  add('exchange-review', 387, sol, [
    turn(
      'same-weight',
      'partial-swap',
      'diagnose',
      'Alterar todas las bolsas puede salir más caro. ¿Qué pasa con seis Golden de 500 g y una nuez XL?',
      'El pedido cuesta 51.500. Al cambiar los seis paquetes baja a 49.700, pero vuelve el envío de 3.500. Cambiar cuatro deja el total en 50.300 con envío gratis.',
      check('G05 × 6, NXL × 1, delivery', 'No change 51,500. Full exchange 53,200. Partial exchange 50,300.'),
    ),
    turn(
      'same-weight',
      'fee-reversal',
      'reject',
      'Should every lower grocery subtotal trigger an offer?',
      'No. At exactly 50,000 for six small Golden bags and a cashew pack, the restored delivery fee outweighs the saving.',
      inspect(
        'public/terms.js',
        'An offer must lower the complete amount payable after discounts and delivery.',
      ),
    ),
    turn(
      'same-weight',
      'reverse-swap',
      'repair',
      'Let the buyer reverse the change without losing an odd leftover.',
      'A buyer can exchange four of five small bags. One small bag remains in the cart. Undo restores the whole selection in one operation.',
      edit('public/offers.js', 'Use one suggestion and keep the old selection for the undo check.'),
    ),
    ...sweep.map((row) => ({
      ...turn(
        'same-weight',
        'server-parity',
        'verify',
        'Compare all Golden size choices with the server for ' +
          row.delivery +
          ' ' +
          (row.coupon ? 'with MAYOR10' : 'without a coupon') +
          '.',
        row.carts +
          ' carts matched. ' +
          row.swaps +
          ' had a saving. ' +
          row.partial +
          ' needed a partial exchange and ' +
          row.withheld +
          ' offered no saving despite available stock.',
        cmd('node traces/pack-checks.js', JSON.stringify(row)),
      ),
      origin: 'price-check',
    })),
    turn(
      'wholesale-checks',
      'server-parity',
      'verify',
      'How much agreement did we actually check?',
      'The four groups covered 14,784 carts and 95,418 in-memory server quotes. These include alternative pack choices for the same cart. They are separate from measured HTTP requests.',
      inspect(
        'traces/pack-checks.json',
        '26 partial exchanges, five withheld offers. The client agreed with the quote for every cart.',
      ),
    ),
  ]);
  add('list-review', 390, terra, [
    turn(
      'list-links',
      'list-privacy',
      'reject',
      'Should a copied cart include the last receipt or all checkout fields?',
      'Use only pack codes and quantities. The recipient must see current terms and make an independent choice.',
      check(
        'Share a discounted delivery with a search query',
        'The new URL must exclude the query, postal code, coupon, receipt and payment choice.',
      ),
    ),
    turn(
      'list-links',
      'list-privacy',
      'reproduce',
      'Can two buyers exchange a draft with no provider integration?',
      'The original route had a CSV download but no link to review the selection.',
      cmd(
        'playwright test e2e/sharing.spec.js',
        'Four failed before the share and preview controls existed.',
        true,
      ),
    ),
    turn(
      'list-links',
      'list-privacy',
      'repair',
      'Keep the selection local to the browser until the second buyer accepts it.',
      'Build a link from the shop origin and a list fragment. Open the normal quick-order preview. Remove the fragment so reloading does not duplicate it.',
      edit('public/share.js', 'Only copy a link after a buyer presses the copy button.'),
      edit('public/quick-order.js', 'Use a bounded list of unique product codes and positive counts.'),
    ),
    turn(
      'list-links',
      'draft-conflict',
      'verify',
      'What if a buyer already has seven bars typed into the quick order?',
      'A malformed link reports the issue. A second valid list warns about the unsaved draft. Neither overwrites the seven bars.',
      check('BPO × 7 followed by a duplicate link and a valid link', 'Seven bars still total 10,150 pesos.'),
    ),
    {
      ...turn(
        'list-links',
        'recovery-priority',
        'reproduce',
        'Accept a shared link while a prior order awaits its receipt. Verify that the retry uses the same key.',
        'The test saw one attempt because the pending message already showed 18,200. That amount was also on the final receipt.',
        cmd(
          'playwright test e2e/sharing.spec.js',
          'Five passed, one failed. Expected two captured retry keys. Received one.',
          true,
        ),
      ),
      failureScope: 'test',
    },
    turn(
      'list-links',
      'recovery-priority',
      'repair',
      'Wait for the final receipt heading and only then examine the request keys.',
      'Eight repeated runs recovered the original receipt with the same key. The full suite also verifies exactly one pack was deducted.',
      edit('e2e/sharing.spec.js', 'Wait for Pedido confirmado and its receipt total before comparing keys.'),
      cmd(
        'playwright test e2e/sharing.spec.js --grep "missing receipt" --repeat-each=8',
        'Eight passed with sixteen order requests.',
      ),
    ),
    turn(
      'wholesale-checks',
      'recovery-priority',
      'diagnose',
      'Why can two valid order requests still mean one successful purchase?',
      'The first response was lost after the server stored its receipt. The second read the same receipt. Count the stock change and receipt identity as well as the HTTP calls.',
      inspect('lib/orders.js', 'Check the saved order inside the transaction before changing inventory.'),
    ),
  ]);
  addResults(add, sol, history);
  for (const session of results)
    for (const row of session.rows) {
      if (row.tools.some((t) => t.error))
        row.failureScope ??= row.origin === 'browser-check' ? 'expected' : 'product';
    }
  return results;
}
