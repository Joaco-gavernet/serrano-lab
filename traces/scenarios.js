// All text is written for this sample. The four development sessions use their
// real IDs and observed results. No local prompt history is read or uploaded.
export const repo = 'Joaco-gavernet/serrano-lab';
export const project = 'serrano-lab';
export const dataset = 'serrano-rsi-01';
export const features = {
  catalog: [1, 'b832329e6dd0f71b1ee5297f10f821021334ab8a'],
  checkout: [2, '7b56a4884615af205eee98595587c56169677d47'],
  orders: [3, 'ffe769f1af657b67b4982c646b6a29b9eb44e25e'],
  'shop-api': [4, 'b9009125586a691c346d6a76c753624125fe05d9'],
  storefront: [5, '21565b138b9faab411a4229f509a895a76041c8f'],
  experiments: [6, 'e74e61dea4ce8b5e0c9c94b5f312ec8ba6403c1a'],
};
const identities = {
  lead: ['01a26b6c-0399-7b42-a85d-fcbb6133541f', '01a26b6e-3d24-7a03-8877-984b7a69191d'],
  search: [
    '01a26b6f-ad2d-7bf2-a782-437a31bf29b5',
    '01a26b6f-ad4b-7372-9e40-ef6cea03ea72',
    '01a26b75-17b2-7fd1-8bad-3a04fc7bb7fc',
  ],
  pricing: [
    '01a26b6f-72fa-7951-84fd-8622f3a2f429',
    '01a26b6f-7317-70a1-a1cd-fd092637dad4',
    '01a26b75-4399-7762-95b6-bf1490a781ca',
  ],
  storage: [
    '01a26b6f-979f-7850-88a1-814bea4441e8',
    '01a26b6f-97bc-7191-9571-0dcbba4dc0f0',
    '01a26b74-fc48-7dc0-a9e7-61ea09f28fd3',
  ],
};
export const root = identities.lead[0];
const sol = 'gpt-6.2-sol',
  terra = 'gpt-6.1-terra';
const run = (input, output, error = false) => ({ name: 'exec_command', input, output, error });
const fail = (cmd, result) => run(cmd, result, true);
const edit = (input, output) => ({ name: 'apply_patch', input, output, error: false });
const observe = (input, output, error = false) => ({ name: 'inspect_log', input, output, error });
const event = (name, input, output) => ({ name, input, output, error: false });
const turn = (feature, input, output, ...tools) => ({ feature, input, output, tools });
const session = (name, minute, model, rows, extra = {}) => ({
  name,
  minute,
  model,
  rows,
  id: identities[name]?.[0] ?? dataset + '-' + name,
  actual: identities[name]?.slice(1) ?? [],
  ...extra,
});
const workers = ['search', 'pricing', 'storage'];
const assignment = [
  'Search the Spanish product catalog',
  'Calculate shipping after discounts',
  'Save stock and receipts atomically',
];
const child = (name, i) => ({
  ...event('spawn_agent', assignment[i], identities[name][0]),
  child: identities[name][0],
});
const joined = (name) => ({
  ...event('wait_agent', identities[name][0], name + ' completed with passing tests'),
  child: identities[name][0],
});
export const scenarios = [
  session('lead', 0, 'gpt-6.3-astra', [
    turn(
      'experiments',
      'Serrano Lab · Coordinate a wholesale store demo and compare the same development traces in both tools.',
      'I split the work across three agents. Search and pricing use Sol low. Storage uses Terra medium.',
      ...workers.map(child),
    ),
    {
      ...turn(
        'storefront',
        'Integrate the agent changes. Check the Spanish catalog, pickup and delivery.',
        'All three tasks passed their focused tests. Both browser sizes completed checkout after a simulated timeout.',
        ...workers.map(joined),
        run('node --test', '22 passed, 0 failed'),
        run('Browser smoke test', '390 px and 1376 px passed'),
      ),
      minute: 10,
    },
    {
      ...turn(
        'experiments',
        'Show how an incident leads to a test, a correction and a repeatable check.',
        'Three isolated regressions failed before the correction and passed after it. Compare shipping, search and retry.',
        run('node traces/regressions.js', '3 reproduced failures, 3 clean checks passed'),
      ),
      minute: 213,
    },
  ]),
  session('search', 1, sol, [
    turn(
      'catalog',
      'Find accented products with several words and keep the source order.',
      'I added Spanish search and stock filters. All three tests now pass.',
      fail('node --test test/catalog.test.js', 'Expected G for CAFÉ granos. Received M, Z, G, A. 3 failed.'),
      edit('public/catalog.js', 'Normalize marks and require every word.'),
      run('node --test test/catalog.test.js', '3 passed'),
    ),
    turn(
      'catalog',
      'Check the real labels, pack sizes and zero-stock items.',
      'Golden has two sizes. A search for caju finds cajú. Filtering stock hides the damaged almond lot.',
      edit('test/products.test.js', 'Add 5 checks for labels and availability.'),
      run('node --test test/products.test.js test/catalog.test.js', '8 passed'),
    ),
  ]),
  session('pricing', 1, sol, [
    turn(
      'checkout',
      'Calculate the free shipping threshold after the wholesale discount.',
      'Equality was charged incorrectly. I changed the comparison so exactly $50,000 ships free.',
      fail(
        'node --test test/checkout.test.js',
        'ships free at exactly 50,000 pesos after the discount: 3500 !== 0. 6 passed, 1 failed.',
      ),
      edit('lib/checkout.js', 'Change <= to < at the discounted threshold.'),
      run('node --test test/checkout.test.js', '7 passed'),
    ),
    turn(
      'experiments',
      'Reproduce defects in isolated copies and report both results.',
      'Temporary copies reproduce the search, shipping and retry defects. The real files stay unchanged.',
      edit('traces/regressions.js', 'Add disposable copies and assert the exact failed test.'),
      run('node traces/regressions.js', 'Each case flipped from 0/1 to 1/1.'),
    ),
  ]),
  session('storage', 1, terra, [
    turn(
      'orders',
      'Keep the receipt and the stock change in the same transaction.',
      'The declined payment no longer consumes two units. Replay also works after reopening SQLite.',
      fail('node --test test/orders.test.js', 'a declined payment does not reduce stock: expected 3, got 1'),
      edit('lib/orders.js', 'Move payment validation and stock debit into one transaction.'),
      run('node --test test/orders.test.js', '4 passed'),
    ),
    turn(
      'shop-api',
      'Expose the store through a small API. Reject malformed JSON and oversized requests.',
      'The API validates the payload and idempotency key. A simulated timeout leaves stock untouched.',
      edit('server.js', 'Serve quotes and orders using the same checkout rules.'),
      run('node --test test/server.test.js', '3 passed'),
    ),
  ]),
];

const checkout = (input, output, ...tools) => turn('checkout', input, output, ...tools);
const quote = (input, output, error = false) => ({ name: 'quote_fixture', input, output, error });
const open = (row, status = 'failed') => ({ ...row, status });
const test = (file, result) => run('node --test test/' + file + '.test.js', result);
const inspect = (file, detail) => event('read_file', file, detail);

// One conversation, including changing requirements and a compacted context.
scenarios.push(
  session('long-checkout', 14, sol, [
    checkout(
      'Serrano · Build one quote for pickup and delivery. Start with a single bag.',
      'The store looks up the price for the SKU. One Non Pareil bag is $21,500.',
      inspect('lib/products.js', 'ANP 21500, 52 available'),
      quote('ANP × 1, pickup', 'subtotal=21500, total=21500'),
    ),
    checkout(
      'The browser can change the displayed amount. Does that affect the charge?',
      'I sent a price of one peso. The server still used $21,500.',
      quote('ANP × 1, unitPrice=1', 'unitPrice=21500'),
    ),
    checkout(
      'I also sell small bars. Set a minimum order of ten thousand.',
      'The minimum applies to the sum of the lines. Six bars are below it.',
      edit('lib/checkout.js', 'Reject subtotal < 10000.'),
      quote('BPO × 6', 'MINIMUM_SUBTOTAL: 8700', true),
      quote('BPO × 7', 'total=10150'),
    ),
    checkout(
      'Can I buy just the one kilo Golden bag?',
      'Yes. The bag costs exactly $10,000, so the order qualifies.',
      quote('G10 × 1', 'subtotal=10000 accepted'),
    ),
    checkout(
      'Keep the 500 g Golden product separate. We got the wrong price in a mixed order.',
      'The cart used a product name as a key. I switched the fixture to distinct package codes.',
      fail('Compare G05 and G10', 'Expected two lines, saw one named Granola Golden'),
      edit('test/checkout.test.js', 'Use distinct SKUs for two packages.'),
      quote('G05 × 1, G10 × 1', '2 lines, total=15300'),
    ),
    checkout(
      'What happens if the same SKU arrives twice?',
      'The quote rejects both lines. The cart combines the quantities before sending.',
      quote('PIS × 1, PIS × 1', 'DUPLICATE_SKU', true),
      quote('PIS × 2', 'total=77800'),
    ),
    checkout(
      'Loose products are in kilograms. Accept a half kilo of almonds.',
      'The current unit is a bag. A half bag fails integer validation. I will wait for a package rule.',
      quote('AGU × 0.5', 'INVALID_QUANTITY', true),
    ),
    checkout(
      'Keep whole bags. Do not change the packaging.',
      'The quote accepts only positive integers. I added examples for zero and fractional quantities.',
      edit('test/checkout.test.js', 'Cover zero, fractions and unsafe integers.'),
      test('checkout', 'Quantity validation passed.'),
    ),
    checkout(
      'Check a numeric string from an old browser form.',
      'The service rejects the string. The browser sends a number.',
      quote('quantity="2"', 'INVALID_QUANTITY', true),
      quote('quantity=2, CAJ', 'subtotal=36400'),
    ),
    checkout(
      'Add delivery for $3,500. Pickup stays free.',
      'The same cart totals $21,500 at pickup and $25,000 with delivery.',
      edit('lib/checkout.js', 'Delivery costs 3500 pesos.'),
      quote('ANP × 1, ship 1900', 'shipping=3500, total=25000'),
    ),
    checkout(
      'Do we need a postcode at the pickup counter?',
      'No. Only shipping needs a four-digit postcode.',
      quote('ANP pickup, no postalCode', 'shipping=0'),
      quote('ANP ship, no postalCode', 'INVALID_POSTAL_CODE', true),
    ),
    checkout(
      'An address with a leading zero loses the first digit.',
      'The fixture parsed the postcode as a number. I kept it as text.',
      fail('postal code round trip', '0123 became 123'),
      edit('test/checkout.test.js', 'Preserve leading zeroes.'),
      quote('ship 0123, ANP', 'subtotal=21500 shipping=3500'),
    ),
    checkout(
      'Check a trailing newline too.',
      'The length check catches it. Only four ASCII digits pass.',
      quote('ship "1900\\n"', 'INVALID_POSTAL_CODE', true),
      quote('ship "1900"', 'valid'),
    ),
    checkout(
      'Offer free delivery at $50,000.',
      'I added the threshold and checked one order above it.',
      edit('lib/checkout.js', 'Set the shipping threshold.'),
      quote('ANP × 3, ship', '64500, shipping=0'),
    ),
    open(
      checkout(
        'I see a delivery charge for five one-kilo Golden bags. Can you reproduce it?',
        'Five bags cost exactly $50,000. The fixture charged another $3,500. The equality check is wrong.',
        quote('G10 × 5, ship 1900', 'expected shipping=0, actual=3500', true),
      ),
    ),
    checkout(
      'Repair the boundary and show both sides.',
      'The threshold is inclusive. One peso below still incurs shipping.',
      edit('lib/checkout.js', 'Charge only below 50000.'),
      quote('fixture subtotal=49999', 'shipping=3500'),
      quote('G10 × 5, ship', 'shipping=0'),
    ),
    checkout(
      'Add the MAYOR10 test coupon.',
      'The coupon removes one tenth of the subtotal in whole pesos.',
      edit('lib/checkout.js', 'Subtract Math.floor(subtotal / 10).'),
      quote('ANP × 1, MAYOR10', 'discount=2150, total=19350'),
    ),
    checkout(
      'Should we round up when the last digit is 9?',
      'I round the discount down. The customer pays $9,009 on a $10,009 test order.',
      quote('fixture subtotal=10009, MAYOR10', 'discount=1000 total=9009'),
    ),
    checkout(
      'Is the minimum measured before or after that discount?',
      'The minimum uses the original subtotal. One qualifying Golden bag can cost $9,000 after the coupon.',
      quote('G10 × 1, MAYOR10', '10000 - 1000 = 9000'),
    ),
    open(
      checkout(
        'The customer gets free shipping even though the discounted total fell below $50,000.',
        'I reproduced the stale free delivery flag. The service compared the original subtotal.',
        fail(
          'Compare shipping with and without coupon',
          'subtotal=50000, discounted=45000, expected 3500, got 0',
        ),
      ),
    ),
    checkout(
      'Apply the delivery threshold only after the discount.',
      'Five Golden bags now cost $48,500 delivered with the coupon. Pickup costs $45,000.',
      edit('lib/checkout.js', 'Compare discountedSubtotal.'),
      quote('G10 × 5, MAYOR10, ship', '45000 + 3500 = 48500'),
      quote('same order, pickup', '45000'),
    ),
    checkout(
      'Check exactly $50,000 after a discount, with whole pesos.',
      'A subtotal of $55,555 gives a $5,555 discount. Delivery is free at the resulting $50,000.',
      quote('fixture subtotal=55555', 'discount=5555, shipping=0'),
    ),
    checkout(
      'Now test a subtotal one peso lower.',
      'At $55,554 the discount remains $5,555. The resulting $49,999 incurs shipping.',
      quote('fixture subtotal=55554', 'discount=5555, shipping=3500, total=53499'),
    ),
    checkout(
      'Summarize the rules before we continue.',
      'The minimum uses the initial subtotal. Shipping uses the discounted subtotal. Only the discount rounds down.',
      event(
        'compact_context',
        'Preserve pricing decisions and failing examples',
        'Retained 10000, 49999, 50000 and MAYOR10.',
      ),
    ),
    checkout(
      'Resume from the summary. What if the coupon field was cleared?',
      'An empty string is invalid. The client must omit the field after clearing it.',
      quote('coupon=""', 'INVALID_COUPON', true),
      quote('coupon omitted', 'discount=0'),
    ),
    checkout(
      'Block a stale or unknown coupon and keep the basket.',
      'An expired code invalidates the quote. It leaves stock and cart quantities unchanged.',
      quote('ANP × 1, MAYOR11', 'INVALID_COUPON', true),
      inspect('lib/checkout.js', 'A quote never commits inventory.'),
    ),
    checkout(
      'The last two Carmel bags sold. Can an old quote reserve them?',
      'No. A quote does not reserve inventory. Placement must check the latest stock again.',
      quote('ACA × 2, stock=2', 'subtotal=36000'),
      quote('ACA × 2, stock=0', 'OUT_OF_STOCK', true),
    ),
    checkout(
      'Test the zero stock product even if the client sends a price.',
      'A client price cannot restore a sold out item.',
      quote('ADA × 1, unitPrice=99999', 'OUT_OF_STOCK', true),
      test('checkout', 'Stock and amount checks passed.'),
    ),
    checkout(
      'What if a line uses a SKU that does not exist?',
      'The entire quote fails. The valid lines do not produce a partial order.',
      quote('PIS + missing SKU', 'UNKNOWN_SKU', true),
      test('checkout', 'Unknown SKU rejected.'),
    ),
    checkout(
      'A broken catalog file has a huge price. Can the total overflow?',
      'The quote checks the amount after multiplication and after adding delivery.',
      inspect('lib/checkout.js', 'Number.isSafeInteger on subtotal and total'),
      quote('fixture price=9007199254740991 × 2', 'INVALID_AMOUNT', true),
    ),
    checkout(
      'Check the three common orders once more.',
      'Single bag, coupon order and free delivery all passed.',
      quote('ANP pickup', '21500'),
      quote('G10 × 5 with MAYOR10 ship', '48500'),
      quote('G10 × 5 ship', '50000'),
    ),
    checkout(
      'What test should block this bug in future?',
      'Check the pair $49,999 and $50,000 after the discount. Keep the pickup control independent.',
      test('checkout', '7 passing checks, including equality and one peso below.'),
    ),
    checkout(
      'Finish with a review note for the next agent.',
      'Use integer pesos, omit blank coupons and check stock at placement. The shipping regression is covered.',
      run('git diff --check', 'No whitespace errors.'),
      test('checkout', '7 passed, 0 failed.'),
    ),
  ]),
);

const catalog = (...a) => turn('catalog', ...a);
const api = (...a) => turn('shop-api', ...a);
const web = (...a) => turn('storefront', ...a);
const orders = (...a) => turn('orders', ...a);
const lab = (...a) => turn('experiments', ...a);
const browser = (input, output, error = false) => ({ name: 'browser_check', input, output, error });
const http = (input, output, error = false) => ({ name: 'mock_http', input, output, error });
const metric = (input, output) => event('sample_metric', input, output);
const negative = (row) => open(row, 'expected_rejection');
scenarios.push(
  session('accent-search', 40, sol, [
    catalog(
      'Serrano · Search for caju without the accent.',
      'The first search missed cajú. I removed combining marks from queries and labels.',
      fail('search caju', 'Expected CAJ, got []'),
      edit('public/catalog.js', 'Compare normalized strings.'),
      test('products', 'CAJ, DAT and CBO found.'),
    ),
    catalog(
      'Try an uppercase query with two spaces.',
      'The filter ignores extra spaces and letter case.',
      browser('  NON   PAREIL ', '1 match: ANP'),
    ),
    catalog(
      'Can customers search the category and the item together?',
      'Yes. Every word can match either field.',
      browser('secos caju', 'Castañas de cajú'),
      browser('rubias pasas', 'Pasas rubias'),
    ),
    catalog(
      'Sort the filtered list. Then remove the filter.',
      'Filtering sorts a new array. Restoring the default leaves the source order intact.',
      test('catalog', '3 passed. PIS remains first in the unfiltered store.'),
    ),
  ]),
  session('two-sizes', 46, terra, [
    catalog(
      'Serrano · Why are two Golden products visible?',
      'There are two real packs, 500 g and 1 kg. Both must be listed.',
      inspect('lib/products.js', 'G05 500 g; G10 1 kg'),
    ),
    web(
      'Give the add buttons unique accessible names.',
      'The name now includes the pack weight.',
      edit('public/app.js', 'Append unit to the product name.'),
      browser('Search Golden', 'Two different add controls.'),
    ),
    orders(
      'Buy both and verify the receipt.',
      'The receipt preserves two independent lines with the same display name.',
      http('POST /api/orders G05 + G10 pickup', '200 total=15300, two items'),
    ),
    catalog(
      'Can sorting by price reverse the package labels?',
      'The $5,300 bag stays attached to G05. The kilo remains G10.',
      test('products', 'Both variants retained.'),
    ),
  ]),
  session('mixed-am', 55, sol, [
    web(
      'Serrano · Fix the empty screen when the stock filter hides a match.',
      'The page now explains how to clear filters.',
      browser('almendra con daño, available=true', '0 cards, no message', true),
      edit('public/app.js', 'Show a clear no-results message.'),
    ),
    catalog(
      'Check that the no-stock almond still exists.',
      'ADA is still searchable when the stock switch is off.',
      browser('dano, all', '1 result, ADA'),
      test('products', '0 results when available=true.'),
    ),
    checkout(
      'While the page is open, test a cart with one bar.',
      'The quote returns the $10,000 minimum. Increasing the quantity to seven allows pickup.',
      quote('BPO × 1', 'MINIMUM_SUBTOTAL', true),
      quote('BPO × 7', '10150'),
    ),
    web(
      'Show that message inside the cart.',
      'The message is announced by the alert region. The customer can change quantities without leaving the page.',
      edit('public/index.html', 'Use role=alert for checkout errors.'),
      browser('Open cart with 1 bar', 'Minimum visible, submit disabled.'),
    ),
    open(
      orders(
        'Stop here. I need to compare payment logs.',
        'I stopped before placing the order. The next session can reuse the same fixture.',
        event('cancel', 'Do not submit payment', 'No order placed.'),
      ),
      'interrupted',
    ),
  ]),
  session('mixed-pm', 83, terra, [
    orders(
      'Serrano · Resume the seven-bar fixture. Force a payment timeout.',
      'The payment timed out. All 100 bars remain in the test inventory.',
      http('POST /api/orders key=bar-1 timeout', '504 PAYMENT_TIMEOUT', true),
      observe('stock BPO', '100 before, 100 after'),
    ),
    api(
      'Check the request log for that timeout.',
      'The response contains the error code and status. The request body was not logged.',
      observe('shop_request', '{"route":"/api/orders","status":504,"code":"PAYMENT_TIMEOUT"}'),
    ),
    web(
      'Switch the simulated payment to approved and submit again.',
      'The receipt shows $10,150 and the badge returns to zero.',
      browser('Change payment, submit', 'Approved. BPO remaining=93.'),
    ),
    orders(
      'Replay the approved request after losing the response.',
      'The same receipt comes back. The second request did not consume any more bars.',
      http('POST key=bar-2 twice', '200 same receipt. BPO remaining=93.'),
      test('orders', 'Replay after reopen passed.'),
    ),
    checkout(
      'Revisit the discount from this morning with those seven bars.',
      'The coupon reduces the subtotal by $1,015. The minimum already passed.',
      quote('BPO × 7 pickup MAYOR10', 'total=9135'),
    ),
  ]),
  session('last-bag', 64, terra, [
    orders(
      'Serrano · Two customers want the final bag. Reproduce the race.',
      'Both quotes saw the same unit. Only one order may commit.',
      run('Prepare isolated stock fixture', 'PIS=1'),
      http('Quote two carts simultaneously', '200, 200'),
    ),
    open(
      orders(
        'Run the old reservation code against the race.',
        'Both requests returned success. The second cart should have failed.',
        fail('race fixture: non-atomic checkout', '2 receipts for 1 bag, final stock=-1'),
      ),
    ),
    orders(
      'Make inventory and receipt storage atomic.',
      'The write transaction starts before the stock check. A conditional debit guards the final unit.',
      edit('lib/orders.js', 'BEGIN IMMEDIATE, update only when stock >= quantity.'),
      http('Competing requests A and B', 'A=200 B=409 OUT_OF_STOCK. Final stock=0.'),
    ),
    orders(
      'Reverse the order of requests.',
      'B can win as well. There is still exactly one receipt.',
      http('Competing requests B and A', 'B=200 A=409 OUT_OF_STOCK, one debit.'),
    ),
    orders(
      'Add two lines so the second one fails.',
      'The first debit was rolled back when the second line failed.',
      test('orders', 'A later item failing rolls back earlier stock changes.'),
    ),
  ]),
  session('request-validation', 72, sol, [
    negative(
      api(
        'Serrano · Send incomplete JSON to the quote route.',
        'The server returns a clear 400 response.',
        http('POST /api/quote {', '400 INVALID_JSON', true),
      ),
    ),
    negative(
      api(
        'Try a body over the limit.',
        'The limit is 32,768 bytes. No order was stored.',
        http('POST /api/orders 32769 bytes', '413 BODY_TOO_LARGE', true),
      ),
    ),
    negative(
      api(
        'Send form data instead of JSON.',
        'The server reports an unsupported content type.',
        http('POST /api/quote text/plain', '415 INVALID_CONTENT_TYPE', true),
      ),
    ),
    negative(
      api(
        'Can a malformed key create a receipt?',
        'A blank idempotency key fails before placement.',
        http('POST /api/orders key=empty', '400 INVALID_KEY', true),
      ),
    ),
    api(
      'Check that the server log excludes private details.',
      'The log contains the route, result, time and duration. It omits the body and key.',
      inspect('server.js', 'Only allowlisted fields appear.'),
      test('server', '3 API checks passed.'),
    ),
  ]),
  session('mobile-cart', 94, sol, [
    web(
      'Serrano · Keep the cart when the customer reloads on a phone.',
      'The cart restores quantities from browser storage.',
      browser('Add CAJ and reload', 'Basket count reset to 0', true),
      edit('public/app.js', 'Restore by SKU on startup.'),
      browser('Reload at 390 px', 'Basket count 1'),
    ),
    web(
      'Recover if the browser saved incomplete JSON.',
      'The page discards an unreadable cart and starts empty.',
      browser('Load truncated cart', 'SyntaxError: unexpected end of JSON', true),
      edit('public/app.js', 'Catch malformed cart JSON.'),
      browser('Reload with truncated cart', 'Catalog displayed. Count 0.'),
    ),
    web(
      'What if an old tab has higher stock than the new catalog?',
      'Loading the page clamps a restored quantity to current stock.',
      browser('Restore 10 Carmel bags with 2 available', 'Count 2'),
    ),
    web(
      'Make the cart usable with the keyboard.',
      'The cart uses a native dialog. Escape closes it and focus returns to the basket.',
      browser('Tab, open dialog, Escape', 'Focus restored.'),
    ),
    web(
      'Check the narrowest layout again.',
      'The product grid fits in 390 px. Categories scroll inside the navigation area.',
      browser('390 × 844 and 1376 × 950', 'No document overflow. 24 entries.'),
    ),
  ]),
  session('discount-race', 102, terra, [
    open(
      web(
        'Serrano · A slow delivery quote replaced the pickup price.',
        'The earlier request completed last. The page showed $25,000 for a $21,500 pickup.',
        browser('Delay shipping 500 ms, choose pickup', 'Stale quote won the race', true),
      ),
    ),
    api(
      'Check the server response order first.',
      'Both calculations were correct. The second request returned first.',
      observe('quote timeline', 'ship 500ms total 25000 | pickup 40ms total 21500'),
    ),
    web(
      'Keep only the latest quote, including errors.',
      'The form tracks a revision. Old success and error responses are ignored.',
      edit('public/app.js', 'Increment revision before sending a quote.'),
      browser('Repeat delayed delivery', 'Pickup remains 21500.'),
    ),
    checkout(
      'Does changing a coupon during the request alter the price?',
      'The submitted order must match the last quoted body. A stale button cannot submit.',
      quote('ANP with MAYOR10', '19350'),
      browser('Clear code while request is open', 'Submit waits for total=21500.'),
    ),
  ]),
  session('timeouts', 113, sol, [
    api(
      'Serrano · Trace a spike in 504 responses on the orders route.',
      'In the sample logs, 12 of 120 checkouts reached the timeout fixture.',
      metric('orders / 10 min', '120 requests, 12 timeouts, 0 stock changes for failures'),
    ),
    orders(
      'Check the decline path as a control.',
      'A decline also preserves stock, but returns a different code.',
      http('POST payment=declined', '400 PAYMENT_DECLINED', true),
      observe('orders', 'No receipt committed.'),
    ),
    web(
      'Make payment failures recoverable without rebuilding the cart.',
      'The cart stays open. A new payment selection triggers another quote.',
      browser('Timeout, switch to approved, confirm', 'Order confirmed. Cart cleared only after success.'),
    ),
    api(
      'How do we tell if the fix helped?',
      'Compare completed orders for the same 12 simulated timeout cases. Eleven recovered. One needs review.',
      metric('recovery replay', '11/12 recovered. One stale browser session remained.'),
    ),
  ]),
  session('key-conflict', 122, terra, [
    orders(
      'Serrano · Retry a request with the JSON keys reversed.',
      'Stable object ordering prevents a false conflict.',
      http('same key, reordered objects', '409 IDEMPOTENCY_CONFLICT', true),
      edit('lib/orders.js', 'Canonicalize nested object keys.'),
      test('orders', 'One receipt after restart.'),
    ),
    negative(
      orders(
        'Change a quantity with that same key.',
        'A changed request must not reuse the receipt.',
        http('reuse key, change quantity', '409 IDEMPOTENCY_CONFLICT', true),
      ),
    ),
    negative(
      orders(
        'Try a different payment outcome with the same successful key.',
        'The stored receipt cannot be repurposed for a decline.',
        http('same key, payment=declined', '409 IDEMPOTENCY_CONFLICT', true),
      ),
    ),
    orders(
      'Prove that the first receipt still works.',
      'The original order replays even if another cart bought the last bag.',
      http('original payload, stock 0', '200 original receipt'),
      test('orders', '4 passed.'),
    ),
  ]),
  session('release', 131, sol, [
    api(
      'Serrano · Check the store after the VPS restart.',
      'The health check succeeded and all product codes were present.',
      http('GET /health', '200 ok'),
      http('GET /api/products', '24 unique SKUs'),
    ),
    orders(
      'Can a saved receipt survive the service restart?',
      'The order store reopened the existing database and returned the first receipt.',
      test('orders', 'Restart and replay passed.'),
    ),
    catalog(
      'Check the two Golden sizes again.',
      'Both entries kept their original identifiers and prices.',
      test('products', 'G05 500 g, G10 1 kg.'),
    ),
    web(
      'Try an end-to-end order from a small screen.',
      'The tax-free sample total is $19,880. The timeout recovered after selecting approval.',
      browser('CAJ × 1, MAYOR10, 1900, delivery', '18200 - 1820 + 3500 = 19880'),
    ),
    lab(
      'Record which failures should block release.',
      'Shipping equality, accent search and duplicate debits now have paired tests.',
      run('node traces/regressions.js', '3/3 fail before correction and pass after.'),
    ),
  ]),
  session('open-cart', 148, terra, [
    web(
      'Serrano · Investigate two tabs editing the same basket.',
      'I can reproduce a stale quantity when two tabs are open.',
      browser('Open tabs A and B with one item', 'Both show one item.'),
    ),
    open(
      web(
        'Update only tab A. Does B see it immediately?',
        'Tab B still shows one. Reloading shows two. The open issue is live cross-tab synchronization.',
        browser('Increment in A and inspect B', 'A=2 B=1 until reload', true),
      ),
      'unresolved',
    ),
  ]),
  session('open-retry', 152, sol, [
    orders(
      'Serrano · Investigate retries with a different line order.',
      'Object keys are normalized. The order of array elements is significant.',
      inspect('lib/orders.js', 'Array.map preserves item order.'),
    ),
    open(
      orders(
        'Reverse two items with the same request key.',
        'The server returns a conflict. Decide whether an item reorder is a different order before changing this behavior.',
        http('ANP, CAJ then CAJ, ANP, same key', '409 IDEMPOTENCY_CONFLICT', true),
      ),
      'needs_decision',
    ),
  ]),
  session('one-line', 160, terra, [
    catalog(
      'Serrano · Confirm the Barra Power unit.',
      'The listed unit is 50 g.',
      inspect('lib/products.js', 'BPO, Barra Power, 50 g'),
    ),
  ]),
  session('cancelled-retry', 165, sol, [
    web(
      'Serrano · Keep payment details out of the storefront.',
      'The demo exposes only a payment result selector.',
      inspect('public/index.html', 'No card input or customer address.'),
    ),
    open(
      api(
        'Cancel the live-provider experiment.',
        'The external request was cancelled. The payment simulator is still active.',
        event('cancel', 'Live integration spike', 'No network call or charge.'),
      ),
      'cancelled',
    ),
  ]),
  session('without-edit', 172, terra, [
    lab(
      'Serrano · Did the last deployment cause inventory loss?',
      'The reported count was a UI filter. No stock mutation was involved.',
      observe('inventory totals', '24 SKUs, one unavailable.'),
      browser('Toggle stock filter', '23 visible with filter, 24 without.'),
    ),
    lab(
      'Do we need a code change?',
      'No. The stock total and visible count measure different things. I closed the report without editing files.',
      run('git diff --stat', 'No changes.'),
    ),
  ]),
);

// The comparison uses actual test outcomes. Dialogue, advice and times are
// scripted. "with" means the corrected source, not a second model evaluation.
import evidence from './evidence.json' with { type: 'json' };
export const comparisons = [
  [
    'shipping',
    'checkout',
    'Keep shipping free at exactly $50,000 after the coupon.',
    'Compare the discounted amount with 50000 using a strict less-than sign for the charge.',
    'The threshold included the wrong side of equality.',
    'Test both sides of the discounted shipping threshold.',
  ],
  [
    'search',
    'catalog',
    'Find products when an accent is missing from a query.',
    'Normalize both strings to NFD and remove combining marks before comparing words.',
    'Lowercasing alone preserved the accent.',
    'Check accented labels with unaccented queries.',
  ],
  [
    'retry',
    'orders',
    'Return the first receipt after a restart without debiting stock twice.',
    'Look up the receipt inside the transaction before checking or changing stock.',
    'The repeated request tried to buy the same stock again.',
    'Replay a successful order after reopening the database.',
  ],
];
for (const [n, [task, feature, prompt, advice, reason]] of comparisons.entries()) {
  const check = evidence.find((c) => c.task === task);
  for (const side of ['without', 'with']) {
    const repaired = side === 'with';
    const counts = repaired ? check.after : check.before;
    const details = check.test + ' · ' + counts.passed + ' passed, ' + counts.failed + ' failed';
    const row = turn(
      feature,
      'Serrano · ' + prompt,
      repaired ? 'The corrected copy passes the same check. ' + advice : reason + ' ' + check.failure,
      inspect(check.file, repaired ? 'Corrected source.' : 'Temporary copy with one known defect.'),
      ...(repaired ? [edit(check.file, advice)] : []),
      run(check.command, repaired ? details : details + ' · ' + check.failure, !repaired),
    );
    if (repaired) row.advice = advice;
    row.status = repaired ? 'verified' : 'failed';
    scenarios.push(
      session(task + '-' + side, 180 + n * 6 + (repaired ? 3 : 0), sol, [row], {
        replay: { task, side, file: check.file, passed: counts.failed === 0 },
      }),
    );
  }
}

// Guard against a misleading improvement when a control, a retry or a
// performance measurement changes at the same time as the code.
scenarios.push(
  session('flaky-signal', 199, sol, [
    open(
      lab(
        'Serrano · A test failed twice in CI. Should we change the price formula?',
        'Both failures happened before a quote came back. The first useful signal is a port collision.',
        fail('node --test test/server.test.js', 'EADDRINUSE on fixed port 4184'),
        fail('node --test test/server.test.js', 'EADDRINUSE on fixed port 4184'),
      ),
    ),
    api(
      'Let the operating system allocate a test port.',
      'Each test now binds to port zero and waits for the listening event.',
      edit('test/server.test.js', 'Use an ephemeral port.'),
      test('server', '3 passed, 0 failed.'),
    ),
    lab(
      'Run the control without changing prices.',
      'The failure disappeared in parallel workers. There was no evidence of a price error.',
      run('Repeat isolated integration tests × 5', '15 passes, no collisions.'),
      metric('pricing fixture', 'Same total before and after.'),
    ),
  ]),
  session('bad-advice', 203, terra, [
    lab(
      'Serrano · Test the suggestion to cache all successful quotes by SKU.',
      'The suggestion looks faster on repeated single-line carts. I kept it in a disposable fixture.',
      metric('sample p95 response time', '32 ms baseline, 7 ms cached.'),
    ),
    open(
      checkout(
        'Keep the product but switch pickup to delivery.',
        'The cached quote undercharged delivery. I rejected this change even though latency improved.',
        quote('ANP pickup', '21500'),
        quote('ANP ship 1900 served from SKU cache', 'Expected 25000, got 21500', true),
      ),
      'rejected_change',
    ),
    checkout(
      'Retain the original implementation and repeat both tests.',
      'The reference calculation returns the correct totals. Delivery and coupon state must be part of any future cache decision.',
      event('discard_experiment', 'Temporary cache fixture', 'No change to the running shop.'),
      quote('ANP pickup, ship', '21500, 25000'),
    ),
  ]),
  session('bilingual-handoff', 208, sol, [
    web(
      'Serrano · Busco dátiles sin tilde y quiero retirar en La Plata.',
      'La búsqueda encuentra Dátiles. El retiro no tiene costo.',
      browser('datiles', 'DAT × 1, $14.300'),
      quote('DAT pickup', 'total=14300'),
    ),
    catalog(
      'Now combine the category with the same unaccented query.',
      'Both words still match one product.',
      browser('desecados datiles', 'DAT'),
    ),
    api(
      'Check the same amount at the API boundary.',
      'The client and server agree on $14,300. No address was sent.',
      http('POST /api/quote DAT pickup', '200 subtotal=14300 total=14300'),
    ),
  ]),
);

import { pulls, pairs, shoppingSessions } from './shopper.js';
Object.assign(features, pulls);
comparisons.push(...pairs);
scenarios.push(...shoppingSessions(session, sol, terra, identities));

import { pulls as updates, pairs as latestPairs, iterationSessions } from './iterations.js';
Object.assign(features, updates);
comparisons.push(...latestPairs);
scenarios.push(...iterationSessions(session, sol, terra, identities));

import { pilotFeature, pilotSessions } from './pilot/sessions.js';
Object.assign(features, pilotFeature);
scenarios.push(...pilotSessions(session, sol));

import { wholesaleFeatures, wholesaleSessions } from './wholesale.js';
Object.assign(features, wholesaleFeatures);
scenarios.push(...wholesaleSessions(session, sol, terra, identities, scenarios));

import { spellingFeatures, correctionSessions } from './corrections.js';
import { probeFeature, probeSessions } from './probes/sessions.js';
Object.assign(features, spellingFeatures, probeFeature);
scenarios.push(...correctionSessions(session, sol, scenarios), ...probeSessions(session, sol));

import { followupFeatures, followupSessions } from './followup.js';
Object.assign(features, followupFeatures);
scenarios.push(...followupSessions(session, sol, scenarios));

import { choiceFeature, choiceSessions } from './choices.js';
Object.assign(features, choiceFeature);
scenarios.push(...choiceSessions(session, sol, scenarios));

import { historyFeature, historySessions } from './history.js';
Object.assign(features, historyFeature);
scenarios.push(...historySessions(session, sol, scenarios));
