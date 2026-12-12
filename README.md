# Serrano Lab

[Shop](http://127.0.0.1:4184/) · [Case index](CASES.md) · [Browser checks](BROWSERS.md) · [Session index](TRACES.md) · [Raindrop](https://app.raindrop.ai/events?org=6edf683c&project=serrano-lab) · [Thought / Criteria](http://127.0.0.1:4183/criteria/features/Joaco-gavernet~serrano-lab~pr-23)

A Spanish wholesale storefront with simulated purchases and reproducible development traces. The private sample project uses the same turn IDs, prompts, responses, model labels, timestamps, tool inputs and results in both systems.

## Follow a failure through a fix

Start with [a pack exchange](CASES.md#applying-earlier-guidance). A pricing rule from a delivery failure applies to a new feature. Follow a failed test, the repair, two independent agent runs, a later change and a browser receipt.

Then open [the two reopened findings](CASES.md#reopened-findings). Two tabs overwrite a cart. Follow the initial report, a failed fix, [the change](https://github.com/Joaco-gavernet/serrano-lab/pull/10), then the browser check. The second row tracks a retry that puts the same order lines in a different sequence.

| Investigation | Sessions | What to look for |
| --- | --- | --- |
| Parallel work | `lead`, `search`, `pricing`, `storage` | Follow three [agent starts](CASES.md#agent-handoffs). All four sessions resume later. |
| One long feature | `long-checkout` | Follow 33 turns from pickup to shipping thresholds, a summary and regression tests. |
| Context switches | `mixed-am`, `mixed-pm`, `two-sizes` | One session touches several features. Several sessions change the same feature. |
| Misleading results | `bad-advice`, `flaky-signal` | A faster cache returns a stale price. A port conflict looks like a price error. |
| Recovery | `shop-lost-receipt`, `shop-stock-race`, `shop-late-quote` | A response goes missing, a second buyer takes the last pack and an old quote arrives late. |
| Test failures | `checkout-debug`, `keyboard-review` | Separate a defect from an assertion that ran too early. |
| Price changes | `quote-review`, `webkit-prices` | Compare a stale quote with a price change after confirmation. Check for fresh consent and one inventory change. |
| Net savings | `wholesale-review`, `chromium-savings` | Include the delivery fee and coupon. Reject a suggestion that would leave the bill unchanged. |
| Reorders | `receipt-review`, `firefox-receipts` | Preserve the original receipt when a price changes or the last pack sells out. |
| Browser setup | `runner-review`, `feedback-review` | Compare a real layout error, a pointer conflict, a stopped worker and an expected rejection. |
| Partial exchanges | `pricing`, `exchange-review`, `bulk-firefox-exchange` | A full exchange loses free delivery. Four smaller packs can still be exchanged at a saving. |
| Wholesale quantities | `storage`, `bulk-webkit-quantity` | Compare a direct edit, two tabs saving the same line and an invalid value on a small phone. |
| Shared lists | `bulk-chromium-sharing` | Review changed prices and unavailable items before accepting a list. Recover an earlier order before opening a link. |
| Regression checks | `wholesale-checks` in the feature filter | Compare 177 pairs of runs by browser and test title. |
| Other outcomes | `cancelled-retry`, `without-edit`, `bilingual-handoff`, `replay-review` | Compare a cancellation, a finding that needs no edit, a language change and an open evaluation question. |

In Thought, select `Joaco-gavernet/serrano-lab`. In Raindrop, select the separate **Serrano Lab** project. Filter for 12 December 2026. Use the [session index](TRACES.md) to match each conversation to the correct feature. The **Session** link opens the whole conversation. Find a specific turn by its number or prompt. A session can link to more than one feature. Count unique session IDs for the project total.

## Verified sample

The [verification result](traces/verified.json) covers **671 turns in 158 sessions**, 1,698 tool calls and 5,161 Thought events. The 116 tool errors include 27 expected API rejections from measured browser checks. The 208 session links cover 25 merged pull requests. The [case index](CASES.md) separates verified failures, changes and checks.

- The main GPT-6.3 Astra session coordinated two GPT-6.2 Sol low agents and one GPT-6.1 Terra medium agent. Twenty-four turns summarize work in those four sessions. They retain the real session IDs. A second summary for the same source turn uses a separate ID with a link to the source. The remaining turns include 184 scripted scenarios, 425 browser checks, four price comparisons, 22 regression replays and 12 first answers from fresh Sol low sessions. The schedule and span timing are synthetic. The browser evidence includes measured times.
- The [initial scenarios](traces/scenarios.js), [shopper cases](traces/shopper.js), [checkout and browser cases](traces/iterations.js) and [wholesale cases](traces/wholesale.js) use actual branch commits. [Records](traces/records.js) produces one canonical JSON record per turn. No private transcripts, customer data, credentials, token estimates or billing data are included.
- `serrano-rsi-01` is the dataset. The Raindrop event ID matches the Thought turn ID. The Raindrop conversation ID matches the Thought external session ID. Both store `sample_record` and `sample_sha256`. These match byte for byte. The Raindrop export projects the separate `event_timestamp_ms` and `trace_started_at_ms` fields to whole seconds. For the 84 turns with a fractional second, read `sample_record.timestamp` for the exact time. Later cases also expose `batch`, `case_id`, `phase`, `origin`, and `expected_errors`. `related_turn_id` points to a finding from a previous release.
- In `checkout-03` and `wholesale-05`, filter by `failure_scope`. Use `product` for a development problem, `test` for an incorrect test, `environment` for a stopped runner, `expected` for an intentional rejection, and `injected` for a known fault in a separate copy. Use `browser_engine` to compare the same case across engines. For the latest release, `tested_revision` identifies the shop build. Each `baseline_turn_id` points to the earlier run in that browser.
- Each of the 157 other sessions has the main session ID in `parent_session_id` on the events in both systems. The native parent columns in Thought stay empty under the append-only ingest policy. The [agent index](CASES.md#agent-handoffs) and the report use the 15 matched start and stop calls for actual spawns. Other sessions are synthetic scenarios.
- Run `npm run traces:check` for an offline count. A verified prefix is immutable. The publisher checks each response and skips previously acknowledged records.
- To verify the live copy, export all matching traces as JSON from the Raindrop **All events** view. Include 12 December 2026. Run `npm run traces:verify -- /path/to/export.json` with the `server-83` SSH profile. The verifier compares all Thought rows and the exported records, including hashes, tools, error spans and Git references. Add `--report` to regenerate the indexes and the offline report at `reports/serrano-review.html` after validation. Open that file in a browser. Use **Follow a fix** for the pricing example. Use **All turns** to search the whole dataset by keyword, session or ID. Each result links to Raindrop, Thought and GitHub. The report makes no network requests until you follow a link.
- The VPS GitHub connection could not read the private repository. [The indexer](traces/criteria.js) reads PR metadata with local `gh` and passes it to the Thought analysis service over SSH. It counts only the calls for each branch in mixed sessions. The GitHub credential stays local.

## Release history

| Batch | Added turns | Purpose |
| --- | ---: | --- |
| Initial release | 116 | Parallel work, a 33-turn checkout, mixed features and interrupted sessions |
| `storefront-02` | 65 | Reopened issues, order recovery and the first browser results |
| `checkout-03` | 227 | Delivery costs, price changes, receipts and three browser engines |
| `sol-04` | 17 | Paired first answers and their dispatch records |
| `wholesale-05` | 246 | Quantity edits, weight searches, pack exchanges, shared lists and repeat tests |

## Guidance pilot

The [pilot](traces/pilot/README.md) compares six pairs of real Sol low sessions. The orchestrator retrieved three active tips from the Thought server. For each pair the two sessions received the same task. One also received the relevant tip. The [case index](CASES.md#paired-sol-sessions) links each original failure, both new answers and their results. All 12 answers passed all 12 checks on their tasks. The six pairs tied. There was no measured advantage in this small sample.

Use the experiment `serrano-rsi-01-sol-pilot` in Thought, or filter by `batch=sol-04` and `origin=agent-trial` in Raindrop. The pilot uses its own experiment so that deliberate regression failures stay separate. The scheduled dispatch and evaluator logs are synthetic. `agent_ms` records the measured duration of each first answer. The paired sessions use the real turn and session IDs. The [public answers](traces/pilot/answers) contain only the requested code.

## Reproduce and evaluate

Run `npm run regressions` with Node 24 or later. The script creates a copy with a single fault and runs the same targeted test on the faulty and corrected versions. It uses temporary files and leaves the running service intact. See the [commands and expected results](traces/evidence.json). The eleven pairs cover discount thresholds, accents, repeated orders, line order, unit prices, import limits, cart identity, price changes, typo recovery, net savings and free delivery receipts.

The replay viewer reads Claude-format transcripts. These synthetic test sessions appear under Claude Code with Sol low in their model metadata. No Claude model ran. The eleven regression pairs compare code versions. They provide no evidence of model improvement or a change in sales.

## Shop

The 24 entries use product names from [Serrano Mayorista](https://www.instagram.com/serranomayorista/) and its [Productos collection](https://www.instagram.com/stories/highlights/17886646734683407/). [Each item links to its source](lib/products.js). Published package sizes are used for Granola Golden, Granola Power and Barra Power. Other bulk products use a sample 1 kg pack. The [photographs are generated illustrations](docs/PHOTOS.md). Prices in ARS, availability, terms, delivery and payments are simulated. The shop never charges or ships an order.

Search by product, code, category or weight. Compare unit prices, save favorites or import a two-column list in **Pedido rápido**. A draft or receipt exports the same format. A repeat order uses current prices and available stock. To try payment recovery, add one bag of castañas de cajú, choose delivery to 1900 and use MAYOR10. The total is $19,880. Select a timeout and then an approved payment. Only approval reduces stock.

For a second path, add one PIS and one G10. Select delivery to 1900. The total is $52,400. Accept the optional Barra Power for $1,450 to reach free delivery. The new total is $50,350. The buyer saves $2,050 after the cost of the extra pack.

[Preview six half-kilo packs of Golden and one pack of walnuts](http://127.0.0.1:4184/#lista=G05:6,NXL:1) with an empty cart. Accept the list and select delivery to 1900 without a coupon. Exchange four of the six half-kilo packs for two 1 kg packs. The total goes from $51,500 to $50,300. Exchanging all six would restore the delivery fee. Undo the change to see the original quantities. Links carry only product codes and quantities. The buyer must approve the list.

Run `node traces/pack-checks.js` to compare package exchanges with the server pricing function. The [95,418 calculations](traces/pack-checks.json) cover 14,784 carts. A partial exchange gave the best price in 26 cases. The shop withheld an exchange in five cases with no saving.

- `npm start` runs the shop with Node and SQLite. The database is in `data/orders.sqlite`.
- `npm test` runs the offline tests. Run `npm ci`, `npx playwright install chromium firefox webkit` and `npm run test:browser -- --browser=all` to run the browser suite. Each test uses an isolated in-memory shop. The 72 checks per engine include 18 widths and automated accessibility scans of 11 views.
- `npm run traces:browser` writes counts, timings and route results to `.local/browser-<engine>.json`. Review the data before adding a new batch. The [first 32 checks](traces/browser.json), [177 checkout checks](traces/engines.json) and [216 wholesale checks](traces/wholesale.json) contain 862 measured API responses. Chromium, WebKit and Firefox produced the same sequence of responses for each of the 72 latest checks. Each engine repeated all 59 checkout checks and ran 13 new ones. Firefox used disjoint groups with one worker each in a temporary Playwright container on the same VPS.

## VPS

The service runs in Docker Compose under `/opt/serrano-lab`. It uses a persistent order volume and a loopback-only port. `sh ops/deploy.sh` ships the committed shop files and checks service health. It excludes the sample logs and local configuration.

To reopen both tunnels when neither is running, use this command.

```sh
ssh -NT -L 127.0.0.1:4183:127.0.0.1:4183 -L 127.0.0.1:4184:127.0.0.1:4184 server-83
```
