import assert from 'node:assert/strict';
import { addReplays, browserTurn, paths, cmd, edit, check, inspect, turn } from './shopper.js';
import runs from './engines.json' with { type: 'json' };

export const batch = 'checkout-03';
export const pulls = {
  'confirmed-price': [14, '3467ed2710e5b5539f6d77a3df13eb28aa484299'],
  'search-recovery': [15, '1212b38807ce29632a66a9af60342b242345785a'],
  'order-savings': [16, '2661c8d925748b908639d57e800e5664cb4abbce'],
  'repeat-purchase': [17, 'f90475daa07b8bafaf9523076fec18d86e7a3b2d'],
  'browser-fit': [18, '417190aa61b6ee3725da94a5c185629d96bb249b'],
  'browser-data': [19, '89edab406b7ba079f97017a1b631ee85a7f60e3b'],
};

export const pairs = [
  [
    'quote-change',
    'confirmed-price',
    'Keep the accepted total fixed through order placement.',
    'Recompute the quote inside the transaction. Reject a changed total before payment or any inventory change.',
    'The API accepted a different price from the one on the confirmation button.',
    'Check the amount again when the order reaches the server.',
  ],
  [
    'typo-search',
    'search-recovery',
    'Offer a clear correction when two adjacent letters are reversed.',
    'Accept one adjacent transposition in a product word. Show an explicit choice only for a unique name.',
    'The query pistahco produced no suggestion even though the intended match was unique.',
    'Use a human typo and a query that matches several names.',
  ],
  [
    'net-saving',
    'order-savings',
    'Recommend an extra pack for free shipping only if the final charge drops.',
    'Compare both totals after coupons and shipping. Exclude suggestions with zero or negative savings.',
    'The proposed pack cost the full delivery fee. The order did not get cheaper.',
    'Try an amount exactly equal to the shipping cost.',
  ],
  [
    'delivery-receipt',
    'confirmed-price',
    'Distinguish home delivery with zero shipping cost from pickup on a receipt.',
    'Save the actual delivery choice on the receipt. A zero fee can also mean free shipping.',
    'An order for home delivery received a pickup receipt.',
    'Check receipts for both delivery choices at a zero fee.',
  ],
];

const engines = ['chromium', 'webkit', 'firefox'];
const cases = [
  [
    'a hidden exact match',
    'filters-hide-match',
    'search-recovery',
    'Respect the current size filter. Offer to remove it while keeping the exact SKU. Back restores the filter.',
  ],
  [
    'Golden shows',
    'equal-weight',
    'search-recovery',
    'The 1 kg bag saves 600 pesos compared with two 500 g packs. The selected product stays unchanged until the buyer switches sizes.',
  ],
  [
    'one typo',
    'typo-search',
    'search-recovery',
    'The suggestion needs an explicit choice. Back restores pistahco. No correction is offered for an ambiguous name or a numeric code.',
  ],
  [
    'a changed price',
    'catalog-price',
    'confirmed-price',
    'The old price of 39,900 is refreshed to 38,900. The product line and the amount needed for free delivery also change.',
  ],
  [
    'a higher price',
    'quote-change',
    'confirmed-price',
    'The stale 18,000 request is rejected. The buyer reviews 18,200 and confirms again. Only the second request reduces stock.',
  ],
  [
    'a damaged receipt',
    'receipt-integrity',
    'repeat-purchase',
    'A receipt with a total inconsistent with its lines is discarded. The valid cart item survives.',
  ],
  [
    'a discounted delivery',
    'delivery-receipt',
    'repeat-purchase',
    'Two columns reproduce the selection. The original receipt shows shipping, a discount of 6,120 and a total of 55,080. The repeat quote is 61,200 before any new discount.',
  ],
  [
    'a draft export',
    'list-roundtrip',
    'repeat-purchase',
    'The downloaded draft contains only PIS and its quantity. The preview adds a cashew pack. The new quote for two pistachio packs and one cashew pack is 96,000.',
  ],
  [
    'a saved receipt',
    'historical-price',
    'repeat-purchase',
    'The original receipt still displays 21,500. The repeat order is quoted at 20,000.',
  ],
  [
    'oversized and unusable',
    'file-validation',
    'repeat-purchase',
    'A large file, a workbook, an empty file and a bad second row cause no cart mutation.',
  ],
  [
    'stock limits on a repeat',
    'repeat-stock',
    'repeat-purchase',
    'The two sold-out Carmel packs stay on the receipt. The buyer can choose to repeat only the available Golden kilo.',
  ],
  [
    'a broken pending',
    'pending-integrity',
    'browser-fit',
    'An empty recovery key is invalid. The saved almond pack still gets a valid 21,500 quote.',
  ],
  [
    'a read-only browser',
    'storage-full',
    'browser-fit',
    'The shop warns that the purchase is held in this tab. The 21,500 test order can still finish.',
  ],
  [
    'the buy control',
    'short-screen',
    'browser-fit',
    'Both Golden sizes expose the complete purchase button at 320 by 568 pixels.',
  ],
  [
    'the mobile sort',
    'native-sort',
    'browser-fit',
    'The native selector remains usable by keyboard and fits a 320 px page. Sorting by kilo starts with Pasas rubias.',
  ],
  [
    'the spelling suggestion',
    'reduced-motion',
    'browser-fit',
    'Three accessibility scans check the spelling correction, minimum offer and itemized receipt with reduced motion.',
  ],
  [
    'two rapid submissions',
    'simultaneous-confirm',
    'browser-fit',
    'Two tabs submit twice each. One HTTP order is sent, one pack is sold and both tabs show a receipt for 18,000 without an error.',
  ],
  [
    'a bar makes',
    'net-saving',
    'order-savings',
    'With a 1,450 peso bar, the total drops from 52,400 to 50,350. Shipping is free.',
  ],
  [
    'adding and removing',
    'coupon-saving',
    'order-savings',
    'The coupon drops the eligible subtotal below the free delivery threshold. The bar now saves 2,195 pesos. Removing the coupon removes the suggestion.',
  ],
  [
    'the minimum suggestion',
    'minimum-pack',
    'order-savings',
    'Buying one extra Golden half kilo meets the minimum. The buyer can undo it with the keyboard.',
  ],
  [
    'the shop never',
    'no-saving',
    'order-savings',
    'A cashew order with delivery totals 21,700. No pack is added or recommended.',
  ],
];

function resultTurn(run) {
  const width = run.title.match(/at (\d+)px$/)?.[1];
  const definitions = cases.filter(([start]) => run.title.startsWith(start));
  assert(definitions.length <= 1, run.title);
  const original = paths.find(([start]) => run.title.startsWith(start));
  const match = width
    ? [
        '',
        'responsive-grid',
        'browser-fit',
        'The cart button stays within the viewport. One HSE pack with delivery costs 39,700 pesos.',
      ]
    : (definitions[0] ?? (original && ['', original[1], 'browser-fit', original[4]]));
  assert(match, run.title);
  const [_, caseId, feature, output] = match;
  const title = run.engine + ' · ' + run.title;
  return { ...browserTurn(run, ['', caseId, feature, title, output]), engine: run.engine };
}

function matrix(add, sol) {
  for (const [n, engine] of engines.entries()) {
    const rows = runs.filter((run) => run.engine === engine);
    assert(rows.length === 59 && new Set(rows.map((r) => r.title)).size === 59);
    for (const [file, group] of Map.groupBy(rows, (r) => r.file)) {
      const suite = file.split('/').at(-1).split('.')[0];
      const turns = group.map(resultTurn);
      const minute = 361 + n * 0.75;
      // Keep long viewport sweeps in their own session, in numerical order.
      if (suite === 'layout') turns.sort((a, b) => a.input.localeCompare(b.input, 'en', { numeric: true }));
      add(
        engine + '-' + suite,
        minute,
        sol,
        turns.map((r, i) => ({ ...r, minute: minute + i * (suite === 'layout' ? 0.25 : 0.58) })),
      );
    }
  }
}

const sourceIds = {
  search: '01a26bcd-8f85-7853-b500-ff8f7baaa900',
  pricing: '01a26bcd-5205-7da2-9b14-081552edbaba',
  storage: '01a26bcd-7029-7f61-a919-57fd5e0c3062',
};
export function iterationSessions(session, sol, terra, identities) {
  const results = [];
  const add = (name, minute, model, rows, extra = {}) =>
    results.push(session(name, minute, model, rows, { batch, ...extra }));
  const resume = (name, model, row) =>
    add(name, 349.5, model, [row], { actual: [sourceIds[name]], offset: 3 });
  add(
    'lead',
    349,
    'gpt-6.3-astra',
    [
      {
        ...turn(
          'confirmed-price',
          'price-review',
          'coordinate',
          'Serrano · Group new work by feature and case in both trace systems. Keep improving the store.',
          'I resumed three scoped agents. I asked for a conservative spelling suggestion, a total that cannot change without consent and an optional pack that reduces the full delivery bill.',
          ...Object.keys(sourceIds).map((name) => ({
            name: 'followup_task',
            input: name,
            output: identities[name][0],
            error: false,
          })),
        ),
        origin: 'development-summary',
        sourceTurn: '01a26baf-9b26-7c21-bd60-9a4734e174f5',
      },
    ],
    { offset: 4, actual: [] },
  );
  resume(
    'search',
    sol,
    turn(
      'search-recovery',
      'typo-search',
      'repair',
      'Offer an explicit correction for a clear one-character typo in a product name.',
      'The transposition in pistahco was missed. The new check handles single edits and keeps ambiguous searches empty.',
      cmd(
        'node --test --test-reporter=dot test/catalog.test.js',
        'Five passed, one failed. Expected Pistacho natural pelado for pistahco. Received null.',
        true,
      ),
      edit(
        'public/catalog.js',
        'Compare one edit or one adjacent swap. A second matching name cancels the suggestion.',
      ),
      cmd('node --test test/catalog.test.js test/products.test.js', '15 passed.'),
    ),
  );
  resume(
    'pricing',
    sol,
    turn(
      'order-savings',
      'net-saving',
      'repair',
      'Only suggest an extra item when it meets the minimum or reduces a valid delivery total.',
      'A zero saving passed the first filter. Requiring a strictly positive saving removes that offer and retains the valid coupon case.',
      cmd('node --test test/terms.test.js', 'Four passed, one failed. The EVEN pack saved zero.', true),
      edit('public/terms.js', 'Skip candidates with zero or negative savings.'),
      cmd('node --test test/terms.test.js', 'Five passed.'),
    ),
  );
  resume(
    'storage',
    terra,
    turn(
      'confirmed-price',
      'quote-change',
      'repair',
      'Check the confirmed amount after receipt lookup and quote validation. Include the delivery choice in the receipt.',
      'The API used to accept a stale amount. A changed total now returns 409. A missing amount returns 400. Neither debits stock.',
      cmd(
        'node --test test/orders.test.js test/server.test.js',
        'Nine passed, three failed. A stale total returned 200.',
        true,
      ),
      edit('lib/orders.js', 'Check the expected total before payment. Return a saved receipt first.'),
      cmd('node --test test/orders.test.js test/server.test.js', '12 passed.'),
    ),
  );
  add('quote-review', 350, terra, [
    turn(
      'confirmed-price',
      'quote-change',
      'reproduce',
      'Send the old browser request to the updated API. Did the buyer agree to the new price?',
      'The button showed 18,000. The request had no accepted total, so validation stopped the order.',
      check(
        'Submit the cashew order from yesterday',
        'Expected PRICE_CHANGED. Received INVALID_EXPECTED_TOTAL.',
        true,
      ),
    ),
    turn(
      'confirmed-price',
      'catalog-price',
      'reproduce',
      'Lower the price after the buyer opens the product list.',
      'The order summary showed the new 38,900 amount. The pistachio line still showed 39,900.',
      check('Compare product and cart line to the API quote', 'Line and total differ by 1,000 pesos.', true),
    ),
    turn(
      'confirmed-price',
      'catalog-price',
      'repair',
      'Refresh the catalog if any quoted unit price has changed.',
      'Re-read the catalog once. Hold the button if the price still disagrees. Recalculate the amount left for free delivery.',
      edit('public/checkout.js', 'Compare every quoted unit price to the line displayed.'),
    ),
    turn(
      'confirmed-price',
      'quote-change',
      'repair',
      'Preserve the confirmed total for the first order and every attempt to recover it.',
      'The pending purchase stores one request and key. A 409 refreshes the price and waits for fresh consent.',
      edit('public/cart-state.js', 'Use the same body including expectedTotal for retries.'),
      cmd('playwright test e2e/prices.spec.js e2e/purchase.spec.js e2e/recovery.spec.js', '12 passed.'),
    ),
  ]);
  add('wholesale-review', 351, sol, [
    turn(
      'search-recovery',
      'typo-search',
      'reject',
      'Should I replace the search query on every likely typo?',
      'No. The buyer may mean another product. A correction is optional. A pack code or unclear name gets no suggestion.',
      check('almndra, P19, pistahco', 'Only pistahco has a unique product name.'),
    ),
    turn(
      'search-recovery',
      'filters-hide-match',
      'repair',
      'Find a product by code after filtering to 500 g.',
      'An exact code outside the filter now has a separate action. Removing the filters keeps the code in the search box.',
      edit(
        'public/app.js',
        'Use separate controls for a typo and an exact match outside the active filters.',
      ),
    ),
    turn(
      'order-savings',
      'net-saving',
      'diagnose',
      'Why does a buyer pay less with an additional bar?',
      'Pistachios and one Golden kilo cost 48,900. The extra bar costs 1,450 and removes a fee of 3,500. The net saving is 2,050 pesos.',
      check('PIS + G10, delivery 1900', '52,400 before and 50,350 after. No item added without a click.'),
    ),
    turn(
      'order-savings',
      'no-saving',
      'reject',
      'Can we show an extra item whenever shipping costs money?',
      'That rule raises the bill on many valid carts. A single cashew pack is too far below the threshold. There is no recommendation.',
      inspect('public/terms.js', 'Require a lower payable total after discounts and shipping.'),
    ),
    turn(
      'repeat-purchase',
      'list-roundtrip',
      'repair',
      'Let repeat buyers reuse a list without sending payment details to a spreadsheet.',
      'A draft or receipt exports two columns, code and quantity. A selected file is read on the buyer’s device and previewed before adding.',
      edit(
        'public/quick.js',
        'Validate small CSV, TXT and TSV files locally with the same parser as pasted lists.',
      ),
    ),
  ]);
  add('receipt-review', 354, terra, [
    turn(
      'repeat-purchase',
      'receipt-integrity',
      'reproduce',
      'Restore a receipt with one valid product but a corrupted total.',
      'A one-peso receipt for a 38,900 product was accepted as the last order.',
      check(
        'Restore malformed last and one valid cart line',
        'Expected empty cart after removal. The invalid receipt was still visible.',
        true,
      ),
    ),
    turn(
      'repeat-purchase',
      'receipt-integrity',
      'repair',
      'Treat the last receipt and the current purchase independently.',
      'Only a consistent receipt survives validation. A valid almond line stays available.',
      edit(
        'public/cart-state.js',
        'Check receipt totals, unit amounts, keys, delivery choice and unique codes.',
      ),
    ),
    turn(
      'repeat-purchase',
      'delivery-receipt',
      'reproduce',
      'Can the receipt distinguish free delivery from pickup and be reused?',
      'The original receipt had quantities and a total. It lacked the line amounts, delivery summary and list download.',
      cmd(
        'playwright test e2e/receipts.spec.js',
        'Five failing checks before the new receipt and file importer.',
        true,
      ),
    ),
    turn(
      'repeat-purchase',
      'delivery-receipt',
      'repair',
      'Keep item prices and the delivery choice on the receipt.',
      'The receipt shows unit price, quantity, line price, subtotal, discount, delivery and total. Repeat orders use the latest prices.',
      edit(
        'public/receipt.js',
        'Render the stored receipt and use current stock to label unavailable lines.',
      ),
      cmd(
        'playwright test e2e/receipts.spec.js e2e/layout.spec.js',
        '20 passed with the original 12 viewport checks.',
      ),
    ),
    turn(
      'repeat-purchase',
      'repeat-stock',
      'reject',
      'Should the shop silently drop a line if the pack sold out?',
      'Keep the full receipt. Indicate each shortage, then let the buyer decide whether to add only available units.',
      check(
        'Repeat ACA × 2 and G10 × 1 after the Carmel lot sells out',
        'The receipt stays at 46,000 and the new order is 10,000.',
      ),
    ),
  ]);
  add('mobile-review', 358, sol, [
    turn(
      'browser-fit',
      'native-sort',
      'reproduce',
      'Inspect the WebKit catalog from 320 to 640 px.',
      'Five widths were 19 px too wide. A 320 px page measured 339 px.',
      cmd(
        'playwright test --browser webkit --max-failures=5',
        'Five failed viewport checks. Eleven passed before the stop.',
        true,
      ),
    ),
    turn(
      'browser-fit',
      'native-sort',
      'diagnose',
      'Which element causes scrolling on the narrow page?',
      'Removing the selector in a temporary DOM measurement brought the viewport back to its intended width. The category rail was unaffected.',
      check('Remove one region at a time in the isolated browser', 'Hiding #sort changed 339 to 320.'),
    ),
    turn(
      'browser-fit',
      'native-sort',
      'reject',
      'Does a transparent selector alone fix the overflow?',
      'The native text still affected scroll width. A 320 px page became 354 px.',
      check('Measure the selector after changing opacity', 'Expected 320, received 354.', true),
    ),
    turn(
      'browser-fit',
      'native-sort',
      'repair',
      'Constrain only the native control. Test sorting with the keyboard.',
      'The wrapper clips the native text and leaves a focus outline. The page stays at the requested width.',
      edit('public/style.css', 'Limit the native control to its wrapper on small screens.'),
    ),
    turn(
      'browser-fit',
      'native-sort',
      'diagnose',
      'Why does the shop show Pasas rubias first when sorting by kilogram?',
      'The first test expected Granola Power from its pack price. The smaller pack costs more per kilogram. The test expectation was wrong.',
      check('Compare the first sorted SKU', 'Expected GPO, received PRU.', true),
      inspect('lib/products.js', 'PRU costs 8,900 per kg. GPO costs 7,100 for 500 g.'),
    ),
    turn(
      'browser-fit',
      'short-screen',
      'reproduce',
      'Can a buyer see the full purchase button on an older phone?',
      'The button was partly below the initial view at 320 by 568 pixels.',
      check('Measure both Golden sizes', 'The first purchase control was 91.8 percent visible.', true),
    ),
    turn(
      'browser-fit',
      'short-screen',
      'repair',
      'Reduce the photo height on short devices.',
      'Both sizes now show the full button with working quantity controls.',
      edit('public/dialogs.css', 'Use the available screen height for the photo and shorter gaps.'),
    ),
  ]);
  add('storage-review', 360, terra, [
    turn(
      'browser-fit',
      'storage-full',
      'reproduce',
      'What if the browser can read saved data but cannot write a new cart?',
      'The warning could disappear behind the next notification. Buyers needed a persistent status in the drawer.',
      check('Simulate QuotaExceededError', 'The drawer had no message about keeping this tab open.', true),
    ),
    turn(
      'browser-fit',
      'storage-full',
      'repair',
      'Allow an in-memory checkout and keep a warning visible.',
      'The order can finish in the current tab. The warning explains that reloading can lose unsaved work.',
      edit('public/checkout.js', 'Read basket.persistent whenever the drawer renders.'),
    ),
    turn(
      'browser-fit',
      'pending-integrity',
      'reproduce',
      'Reload an interrupted purchase with an empty recovery key.',
      'The invalid recovery state opened the drawer and blocked normal editing.',
      check('Load a pending request with an empty key', 'The cart opened instead of staying closed.', true),
    ),
    turn(
      'browser-fit',
      'pending-integrity',
      'repair',
      'Validate the recovery identifier separately from valid cart lines.',
      'The invalid request is ignored. The original almond still qualifies for checkout.',
      edit('public/cart-state.js', 'Require a generated UUID for a pending key.'),
    ),
    turn(
      'browser-fit',
      'simultaneous-confirm',
      'reproduce',
      'Repeat the double-submit test with both tabs active.',
      'One run passed and the next showed a stale-cart warning under the correct receipt. Inventory was still correct.',
      check(
        'Run the six additional tests twice',
        '11 passed and one failed. The second tab still showed an error.',
        true,
      ),
    ),
    turn(
      'browser-fit',
      'simultaneous-confirm',
      'repair',
      'Distinguish a new receipt in the other tab from an active changed cart.',
      'If the receipt is new and the cart is clear, identify the other tab as the source of confirmation. Keep the warning for a changed cart.',
      edit('public/checkout.js', 'Compare the receipt ID before and after acquiring the lock.'),
    ),
    turn(
      'browser-fit',
      'simultaneous-confirm',
      'verify',
      'Repeat the same race twelve times.',
      'Twelve independent runs sent twelve order requests in total. Each run sold exactly one pack and both tabs showed a receipt.',
      cmd(
        'playwright test e2e/resilience.spec.js --grep "two rapid submissions" --repeat-each=12',
        '12 passed. Twelve POST /api/orders log entries.',
      ),
    ),
  ]);
  add('runner-review', 361, terra, [
    {
      ...turn(
        'browser-data',
        'firefox-launch',
        'reproduce',
        'Did the first local Firefox run expose a checkout failure?',
        'The local browser helper stopped during launch. No checkout assertion ran. Use an isolated Firefox process on the same VPS.',
        cmd('playwright test --browser firefox', 'The browser helper stopped before the page opened.', true),
      ),
      failureScope: 'environment',
    },
    turn(
      'browser-fit',
      'responsive-grid',
      'reproduce',
      'Which widths failed once Firefox could load the app?',
      'The header extended beyond the viewport at 768 and 1061 pixels. A separate test timed out while clicking in two tabs.',
      check(
        'Firefox header at 768 and 1061',
        'Two overflowing headers. The initial run passed 44 of 47 checks.',
        true,
      ),
    ),
    turn(
      'browser-fit',
      'responsive-grid',
      'repair',
      'Preserve the cart button while shrinking the search field.',
      'Both the search container and the input can now shrink below their default width. The cart stays inside the header.',
      edit('public/style.css', 'Set min-width to zero on the search container and input.'),
    ),
    {
      ...turn(
        'browser-data',
        'two-tabs',
        'repair',
        'Does the click timeout prove the quantity calculation failed?',
        'The two pages were competing for pointer focus. Check that each real button is enabled and then trigger both clicks from the pages. Keep both quantity assertions.',
        check('Two simultaneous pointer clicks in Firefox', 'locator.click timed out after 5500 ms.', true),
        edit(
          'e2e/recovery.spec.js',
          'Activate the two enabled buttons in parallel and verify the resulting cart in both tabs.',
        ),
      ),
      failureScope: 'test',
    },
    {
      ...turn(
        'browser-data',
        'firefox-memory',
        'reproduce',
        'Can a single Firefox process run all 59 checks on the small test host?',
        'The browser or worker closed three times near the container memory limit. Layout, accessibility and two tabs all lost their page. Rerun these checks with fresh processes.',
        cmd(
          'playwright test --browser firefox --workers=1',
          '56 passed. Three pages or workers closed, including a worker with SIGKILL.',
          true,
        ),
      ),
      failureScope: 'environment',
    },
    turn(
      'browser-data',
      'firefox-memory',
      'repair',
      'Keep the same browser checks and limit the memory held between them.',
      'Divide the run into six disjoint groups. Check that every title appears exactly once and that all requests are kept.',
      inspect(
        'traces/browser-reporter.js',
        'Save each completed group separately, including assertion counts, request codes and elapsed time.',
      ),
    ),
    turn(
      'browser-data',
      'firefox-memory',
      'verify',
      'Did any browser checks disappear when the run was split?',
      'Six groups passed with 10, 10, 10, 10, 10 and 9 checks. Each engine has 59 unique titles and 118 recorded responses.',
      cmd(
        'playwright test --browser firefox --workers=1 --fully-parallel --shard=N/6',
        '59 passed. No duplicate titles. 118 API results.',
      ),
    ),
  ]);
  add('feedback-review', 368, sol, [
    turn(
      'browser-data',
      'negative-controls',
      'diagnose',
      'Should all HTTP errors count as regressions?',
      'A deliberate price change, declined payment, timeout and stock conflict are expected. Each browser test checks what happens next.',
      inspect(
        'traces/engines.json',
        'Four expected error responses per engine. Three engines returned the same error codes.',
      ),
    ),
    turn(
      'browser-data',
      'negative-controls',
      'verify',
      'Do the targeted tests catch the original failure in a separate copy?',
      'All eleven isolated faults failed their focused checks. The unchanged checkout code and the other corrected implementations passed the corresponding checks.',
      cmd(
        'node traces/regressions.js',
        'Eleven matched before and after pairs. Each before result failed and each after result passed.',
      ),
    ),
    turn(
      'browser-data',
      'impact',
      'defer',
      'Can we use this evidence to claim that guidance improved model performance or revenue?',
      'The test copies differ by one known change. To measure model performance, assign the same starting code to independent runs with and without guidance. Revenue needs real traffic and consent.',
      inspect(
        'traces/evidence.json',
        'This sample contains deterministic tests. There are no live sales or randomized model trials.',
      ),
    ),
  ]);
  matrix(add, sol);
  addReplays(add, sol, pairs, 365);
  for (const s of results)
    for (const r of s.rows) {
      if (r.tools.some((t) => t.error)) {
        r.failureScope ??= s.replay
          ? 'injected'
          : r.origin === 'browser-check'
            ? 'expected'
            : r.caseId === 'native-sort' && r.phase === 'diagnose'
              ? 'test'
              : 'product';
      }
    }
  return results;
}
