import assert from 'node:assert/strict';
import evidence from './evidence.json' with { type: 'json' };
import browser from './browser.json' with { type: 'json' };

export const batch = 'storefront-02';
export const pulls = {
  'replay-order': [7, 'ba46b03c6a1d4e6657c7948911eb70d69ecc290f'],
  'pack-search': [8, 'a1868361265371b5b58572d710f6677716f76933'],
  'wholesale-import': [9, '20a8233f619171fed7c5f6bbdb3f1ad5bcff9ad7'],
  'shared-cart': [10, 'b3880fd89417467a7aa3815ef591f0e6fd9d3c05'],
  'storefront-design': [11, 'd44b71881edd712ba8ee03bbea6358c384c9ad15'],
  'shop-journeys': [12, '4be7530d24a7f6acb87d27aab4c5c3c9294ca86e'],
  evidence: [13, '9d831812651374a9505a40d94f4795137186fd95'],
};

export const pairs = [
  [
    'line-order',
    'replay-order',
    'Return the original receipt for a retry with reversed lines.',
    'Sort the request lines by SKU for comparison. Keep the original receipt and still reject changes to the order.',
    'After restart the same order with reversed lines returned a conflict.',
    'Test retries when the client rebuilds its item list.',
  ],
  [
    'unit-price',
    'pack-search',
    'Compare the prices of two package sizes per kilogram.',
    'Divide the price by the weight in kilograms before sorting. Convert grams first.',
    'The 500 g pack looked cheaper until both were priced per kilogram.',
    'Compare the same product in packs of different sizes.',
  ],
  [
    'import-stock',
    'wholesale-import',
    'Add a spreadsheet to an existing cart without exceeding stock.',
    'Add the existing quantity to all repeated rows before checking stock. Reject an invalid list in full.',
    'Four new packs plus 15 in the cart exceeded 18 available.',
    'Check a duplicate code on two nonconsecutive rows.',
  ],
  [
    'cart-identity',
    'shared-cart',
    'Keep checkout identity stable after the cart reloads in another order.',
    'Use SKU order when comparing the live basket to a quoted request. Check the quantities again inside the browser lock.',
    'A change in item order triggered a false warning about another tab.',
    'Verify that reversing two clicks does not change the order identity.',
  ],
];

export const cmd = (input, output, error = false) => ({ name: 'exec_command', input, output, error });
export const check = (input, output, error = false) => ({ name: 'browser_check', input, output, error });
export const edit = (input, output) => ({ name: 'apply_patch', input, output, error: false });
export const inspect = (input, output) => ({ name: 'read_file', input, output, error: false });
export const turn = (feature, caseId, phase, input, output, ...tools) => ({
  feature,
  caseId,
  phase,
  input,
  output,
  tools,
  status:
    {
      repair: tools.some((t) => t.error) ? 'recovered' : 'passed',
      reproduce: 'failed',
      verify: 'verified',
      reject: 'rejected_change',
      defer: 'unresolved',
    }[phase] ?? 'passed',
});
const commits = {
  lead: '01a26baf-9b26-7c21-bd60-9a4734e174f5',
  search: '01a26bb0-db83-7da1-9b84-bcac96b0fbf9',
  storage: '01a26bb0-f03d-76b1-afc7-538bf0492a91',
  pricing: '01a26bb1-0d0f-7ea0-894c-18929654544d',
};

// Match by an explicit prefix, so retitling or dropping a browser check fails
// the build instead of silently attaching its results to a different case.
export const paths = [
  [
    'all product photos',
    'merchandising',
    'storefront-design',
    'Check that each SKU has a photo, a product name and its own URL.',
    'All 24 photos decoded. Product links use the SKU and each control has a unique ID.',
  ],
  [
    'an unavailable lot',
    'sold-out',
    'storefront-design',
    'What happens when the requested almond lot is sold out?',
    'The lot is unavailable. The buyer can choose an available almond instead.',
  ],
  [
    'downloads only',
    'wholesale-csv',
    'wholesale-import',
    'Download the wholesale list and preview the sample rows.',
    'The file has a header and 24 products. Two ANP and one CAJ add up to 61,200 pesos.',
  ],
  [
    'filter draft',
    'price-range',
    'storefront-design',
    'Cancel a reversed price range. Then keep available 500 g packs under $6,000.',
    'The draft did not change results. Golden survives reload. Removing the price cap returns both 500 g packs.',
  ],
  [
    'keeps favorite',
    'favorites',
    'storefront-design',
    'Save a walnut in one tab, then remove it in a second tab.',
    'Both tabs agree on the saved items. The empty state links back to the full catalog.',
  ],
  [
    'sorts both',
    'unit-price',
    'pack-search',
    'Compare Golden by kg and recover from a search with no results.',
    'G10 leads the comparison. Reset restores all 24 entries. Escape returns focus to the NXL link.',
  ],
  [
    'stock limit',
    'stock-boundary',
    'shared-cart',
    'Add one of the last two Carmel packs, then try to add two more.',
    'The detail view allows only one more unit. The plus button stops at two.',
  ],
  [
    'switches package',
    'pack-links',
    'pack-search',
    'Switch Golden from 500 g to 1 kg and test history, reload and three units.',
    'The query survives Back. The 1 kg link reopens on Forward. Three units total 30,000 pesos.',
  ],
  [
    'mobile order bar',
    'mobile-cart',
    'storefront-design',
    'Reach the very last item with a sticky order bar at 375 × 640.',
    'The last plus control remains reachable. The order bar opens the 75,100 peso cart.',
  ],
  [
    'product, help',
    'accessible-checkout',
    'shop-journeys',
    'Scan the storefront, help, filters, paste form, product and checkout after animations finish.',
    'All six automated accessibility scans passed. Manual assistive technology testing remains separate.',
  ],
  [
    'minimum order',
    'minimum-undo',
    'shared-cart',
    'Go back to shopping below the minimum, add a second pack, remove both and undo.',
    'The cart starts 4,700 short. Two packs reach 10,600. Undo restores both units.',
  ],
  [
    'one kilo',
    'minimum-discount',
    'shared-cart',
    'Apply MAYOR10 to a cart worth exactly 10,000 pesos before discount.',
    'The qualifying order is accepted for 9,000 pesos.',
  ],
  [
    'order with items',
    'cart-identity',
    'shared-cart',
    'Add castañas before pistachios, confirm and repeat the order.',
    'Both carts total 57,100 pesos. No false warning about a second tab.',
  ],
  [
    'pasting an invalid',
    'import-stock',
    'wholesale-import',
    'Try to exceed stock with a duplicate pasted code and an existing line.',
    'The third line is rejected without changing the cart. Correcting it gives four units for 79,000 pesos.',
  ],
  [
    'wrong postal',
    'payment-recovery',
    'shop-journeys',
    'Try an incomplete postal code, a wrong coupon, a decline and a payment timeout.',
    'Correcting the postal code and coupon gives 19,880 pesos. The first two payment attempts leave the cart intact. Only approval clears it.',
  ],
  [
    'a lost confirmation',
    'lost-receipt',
    'replay-order',
    'Disconnect after the server saves the last two packs. Reload and request the receipt.',
    'Both requests used the same key. The buyer recovered one receipt for 36,000 pesos and the lot has zero stock.',
  ],
  [
    'a second buyer',
    'stock-race',
    'shared-cart',
    'Let another buyer take the last two units between quote and confirmation.',
    'The first buyer gets an inventory warning and an empty cart. No additional order was created.',
  ],
  [
    'a stale response',
    'late-quote',
    'shared-cart',
    'Delay a pickup quote until a later shipping quote has loaded.',
    'The late pickup response does not remove the delivery fee. The final charge is 21,700 pesos.',
  ],
  [
    'an offline catalog',
    'offline',
    'shop-journeys',
    'Fail the first product request and the first quote, then retry both.',
    'The shop recovers. No order goes through before a valid quote.',
  ],
  [
    'two tabs',
    'two-tabs',
    'shared-cart',
    'Add a different item in each tab at once, remove one and submit.',
    'Both tabs reached 60,400 pesos and then 38,900. Both reported the same receipt.',
  ],
];

export function browserTurn(run, route) {
  const [, caseId, feature, input, output] = route;
  const tools = [
    {
      name: 'playwright',
      input: run.file + ' · ' + run.title,
      output: `${run.status} · ${run.actions} actions · ${run.assertions} assertions · ${run.durationMs} ms`,
      error: false,
    },
    ...run.requests.map(({ route, status, code, duration_ms }) => ({
      name: 'shop_request',
      input: 'POST ' + route,
      output: `${status} ${code} · ${duration_ms} ms`,
      error: status >= 400,
      expected: status >= 400,
    })),
  ];
  return {
    ...turn(feature, caseId, 'verify', input, output, ...tools),
    origin: 'browser-check',
    evidence: run.title,
  };
}

export function shoppingSessions(session, sol, terra, identities) {
  const results = [];
  const add = (name, minute, model, rows, extra = {}) =>
    results.push(session(name, minute, model, rows, { batch, ...extra }));
  const resume = (name, minute, model, row) =>
    add(name, minute, model, [row], { actual: [commits[name]], offset: name === 'lead' ? 3 : 2 });
  const workers = ['search', 'pricing', 'storage'];
  resume(
    'lead',
    317,
    'gpt-6.3-astra',
    turn(
      'storefront-design',
      'store-refresh',
      'coordinate',
      'Serrano · Improve wholesale ordering on phones and desktops. Keep the test cases in both trace systems.',
      'I resumed the search, import and order agents. The new storefront uses 24 illustrative photos and two responsive cover sizes. The VPS kept the order volume.',
      ...workers.map((name) => ({
        name: 'followup_task',
        input: name,
        output: identities[name][0],
        error: false,
      })),
      cmd('npm test', '44 passed on the first storefront release'),
      cmd('npm run test:browser', '32 passed, including 12 widths and 6 accessibility scans'),
      cmd('sh ops/deploy.sh', 'Healthy. Same database volume.'),
    ),
  );
  resume(
    'search',
    318,
    sol,
    turn(
      'pack-search',
      'unit-price',
      'repair',
      'Find both Golden sizes, compare them per kg and support Spanish plurals.',
      'The five new checks now pass. A 50 g bar does not match 500 g. The 1 kg pack is less expensive per kg.',
      cmd(
        'node --test --test-reporter=dot test/catalog.test.js',
        '3 passed, 5 failed before the search change',
        true,
      ),
      edit('public/catalog.js', 'Compare unit tokens exactly and divide by weight in kilograms.'),
      cmd('node --test test/catalog.test.js test/products.test.js', '13 passed'),
    ),
  );
  resume(
    'pricing',
    318,
    sol,
    turn(
      'wholesale-import',
      'import-stock',
      'repair',
      'Validate spreadsheet additions against the quantities already in the cart.',
      'When 15 of 18 packs are in the cart, adding 3 and then 1 is invalid. The third pack is the limit.',
      cmd(
        'node --test test/quick-order.test.js',
        '5 passed, 1 failed. Accepted four additional packs.',
        true,
      ),
      edit('public/quick-order.js', 'Include the cart and prior rows in the remaining inventory.'),
      cmd('node --test test/quick-order.test.js', '6 passed'),
    ),
  );
  resume(
    'storage',
    318,
    terra,
    turn(
      'replay-order',
      'line-order',
      'repair',
      'Reopen the first retry investigation. Ignore line order and keep every other comparison.',
      'A retry with reversed lines and the original key returns its first receipt after restart. Changed quantities, delivery, payment and coupon still conflict.',
      cmd(
        'node --test test/orders.test.js',
        '5 passed, 1 failed. IDEMPOTENCY_CONFLICT on identical quantities.',
        true,
      ),
      edit('lib/orders.js', 'Sort a copy of the lines by SKU before saving the comparison payload.'),
      cmd('node --test test/orders.test.js', '6 passed'),
    ),
  );
  add('basket-diagnosis', 319, terra, [
    turn(
      'shared-cart',
      'two-tabs',
      'reproduce',
      'Revisit open-cart with two tabs reading the same cart.',
      'Both tabs read an empty cart. Writing both stale copies loses one addition.',
      check(
        'Start with A and B empty. Add PIS in A, then ANP in B.',
        'Expected PIS and ANP. Only ANP remained.',
        true,
      ),
    ),
    turn(
      'shared-cart',
      'two-tabs',
      'reject',
      'Is a storage listener enough?',
      'It refreshes an idle tab but simultaneous writes can still start from the same value.',
      check(
        'Synchronize two read operations before either write',
        'Both saw revision 0. One update lost.',
        true,
      ),
    ),
    turn(
      'shared-cart',
      'two-tabs',
      'repair',
      'Make a cart change read the latest value inside a browser lock.',
      'Each operation now reads the newest cart before applying a delta. Other tabs listen for changes.',
      edit('public/cart-state.js', 'Acquire a named lock, restore, apply, save and notify.'),
    ),
    turn(
      'shared-cart',
      'cart-identity',
      'reproduce',
      'Try castañas first, then pistachios. Does checkout still work?',
      'A false stale-order warning prevented confirmation even with a single tab.',
      check(
        'Reverse catalog insertion order',
        'Expected Pedido confirmado. Received an empty confirmation.',
        true,
      ),
    ),
    turn(
      'shared-cart',
      'cart-identity',
      'repair',
      'Compare ordered SKU and quantity pairs.',
      'Both representations now use a stable order. Quantity changes still require a new quote.',
      edit('public/cart-state.js', 'Sort cart keys before constructing order lines.'),
      cmd('node --test test/cart-state.test.js', 'Three checks passed.'),
    ),
  ]);
  add('checkout-debug', 330, sol, [
    turn(
      'shop-journeys',
      'payment-recovery',
      'reproduce',
      'Select home delivery and type 1900.',
      'The selected radio changed, but the input stayed disabled.',
      check('Fill #postal', 'Timeout. The input stayed hidden.', true),
    ),
    turn(
      'storefront-design',
      'payment-recovery',
      'diagnose',
      'Check which element receives delivery changes.',
      'The help disclosure and radio container shared the same ID.',
      inspect('public/index.html', 'Two elements had id="delivery".'),
    ),
    turn(
      'storefront-design',
      'payment-recovery',
      'repair',
      'Use a separate attribute for help topics.',
      'The delivery listener now points to the radio group.',
      edit('public/index.html', 'Set data-topic only on the help disclosures.'),
    ),
    turn(
      'shop-journeys',
      'minimum-undo',
      'reproduce',
      'Remove both packs and use the undo button.',
      'The button was visible, but it was outside the active dialog and could not receive a click.',
      check('Click #toast button from the open drawer', 'Timeout after removal.', true),
    ),
    turn(
      'storefront-design',
      'minimum-undo',
      'repair',
      'Put undo inside the active dialog.',
      'The removal can now be reversed with one click.',
      edit('public/ui.js', 'Place the notification inside the active dialog before opening the popover.'),
    ),
    turn(
      'shop-journeys',
      'lost-receipt',
      'diagnose',
      'Why did the recovery test report one request rather than two?',
      'The amount was already visible in the recovery message. The test checked it before the second request finished.',
      check('Assert the amount, then count requests', 'Expected 2. Received 1.', true),
    ),
    turn(
      'shop-journeys',
      'lost-receipt',
      'repair',
      'Wait for the receipt heading before checking the request count.',
      'The check now proves a retry used the original key and that both units were removed exactly once.',
      edit('e2e/recovery.spec.js', 'Wait for Pedido confirmado, then check the amount, keys and stock.'),
    ),
  ]);
  add('keyboard-review', 334, sol, [
    turn(
      'shop-journeys',
      'accessible-checkout',
      'reproduce',
      'Compare visible button text with accessible names.',
      'The order counter and sold-out action had different accessible names.',
      check('axe · storefront', 'label-content-name-mismatch on #basket and ADA', true),
    ),
    turn(
      'storefront-design',
      'accessible-checkout',
      'repair',
      'Use the visible order name and label the sold-out action accurately.',
      'An assistive reader gets the same action and the current quantity.',
      edit('public/index.html', 'Expose the real label and a screen reader unit count.'),
    ),
    turn(
      'shop-journeys',
      'accessible-checkout',
      'diagnose',
      'Why do only the animated dialogs fail the contrast scan?',
      'The scan sampled an intermediate opacity. Test the settled view after the animation finishes.',
      check('Compare immediate and settled scans', 'The settling check removed both transient failures.'),
    ),
    turn(
      'storefront-design',
      'unit-price',
      'reproduce',
      'Close the NXL detail view with Escape after a search.',
      'The URL changed, then a new catalog render discarded focus.',
      check('Expect the NXL link to have focus', 'Element inactive after history navigation.', true),
    ),
    turn(
      'storefront-design',
      'unit-price',
      'repair',
      'Restore the product link after the filter view renders.',
      'Keyboard navigation continues from the selected product.',
      edit('public/ui.js', 'Restore focus by SKU after rendering.'),
    ),
  ]);
  add('deployment-check', 344, terra, [
    turn(
      'evidence',
      'store-refresh',
      'verify',
      'Check the deployed shop and the isolated test database.',
      'The shop serves 24 items and the live order volume remains attached. The browser suite uses an empty store per case.',
      cmd('GET /health', '200 ok'),
      cmd('GET /api/products', '24 products'),
      inspect('e2e/shop.js', 'createShop in memory, ephemeral port.'),
    ),
    turn(
      'evidence',
      'data-minimization',
      'verify',
      'Which fields enter each synthetic browser record?',
      'The report keeps counts, test name, duration and response codes. It excludes cookies, address data, headers and payment keys.',
      cmd('npm run traces:browser', '32 checks and 64 HTTP results. Three expected errors.'),
    ),
  ]);

  add('replay-review', 344, sol, [
    turn(
      'evidence',
      'replay-validity',
      'verify',
      'How do we know the test detects the fault?',
      'All seven tests fail when the specific fault is present in a temporary copy. The same commands pass on the corrected files.',
      cmd('node traces/regressions.js', 'Seven before and after pairs. No change to live order data.'),
    ),
    turn(
      'evidence',
      'replay-validity',
      'defer',
      'Do the corrected copies prove that showing the advice makes agents more effective?',
      'No. These checks show that the fixes work. A model comparison still needs independent trials with and without the advice.',
      inspect('traces/evidence.json', 'The input code differs across sides. The tests are identical.'),
    ),
  ]);
  const sessions = new Map();
  for (const run of browser) {
    const width = run.title.match(/at (\d+)px$/)?.[1];
    const route = width
      ? [
          '',
          'responsive-grid',
          'shop-journeys',
          'Check the shop at ' + width + ' px. Can I reach the last product and confirm the total?',
          'The grid fits. The order control remains on screen. Home delivery for one HSE pack totals 39,700 pesos.',
        ]
      : paths.find(([prefix]) => run.title.startsWith(prefix));
    assert(route, run.title);
    const name = width ? 'responsive-grid' : route[1];
    if (!sessions.has(name)) sessions.set(name, []);
    sessions.get(name).push(browserTurn(run, route));
  }
  assert.equal(sessions.size, paths.length + 1);
  for (const [i, [name, rows]] of [...sessions].entries())
    add('shop-' + name, name === 'responsive-grid' ? 337 : 337 + (i % 6), sol, rows);
  addReplays(add, sol, pairs, 340);
  return results;
}

export function addReplays(add, sol, cases, minute) {
  for (const [i, [task, feature, input, advice]] of cases.entries()) {
    const sample = evidence.find((c) => c.task === task);
    for (const side of ['without', 'with']) {
      const passed = side === 'with';
      const run = passed ? sample.after : sample.before;
      const row = turn(
        feature,
        task,
        passed ? 'verify' : 'reproduce',
        'Serrano · ' + input,
        passed ? 'The corrected copy passes. ' + advice : sample.failure,
        inspect(sample.file, passed ? 'Corrected copy.' : 'Isolated copy with one fault.'),
        ...(passed ? [edit(sample.file, advice)] : []),
        cmd(
          sample.command,
          `${sample.test} · ${run.passed} passed, ${run.failed} failed${passed ? '' : ' · ' + sample.failure}`,
          !passed,
        ),
      );
      if (passed) row.advice = advice;
      add(task + '-' + side, minute + i + (passed ? 0.5 : 0), sol, [row], {
        replay: { task, side, file: sample.file, passed },
      });
    }
  }
}
