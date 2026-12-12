# Serrano Lab

[Shop](http://127.0.0.1:4184/) · [Case index](CASES.md) · [Browser checks](BROWSERS.md) · [Session index](TRACES.md) · [All turns](https://app.raindrop.ai/datasets?org=6edf683c&project=serrano-lab&dataset=7c3ac0ce-d81b-4300-b1f5-d4b387e60573) · [Conversations](https://app.raindrop.ai/datasets?org=6edf683c&project=serrano-lab&dataset=5b7c2805-0abf-49ac-8a00-c8cbaf48a57f) · [Raindrop Events](https://app.raindrop.ai/events?org=6edf683c&project=serrano-lab) · [Thought / Criteria](http://127.0.0.1:4183/criteria/features/Joaco-gavernet~serrano-lab~pr-23)

A Spanish wholesale storefront with simulated purchases and reproducible development traces. The private sample project uses the same turn IDs, prompts, responses, model labels, timestamps, tool inputs and results in both systems.

Thought and Raindrop Datasets contain **1,006 matching turns in 237 sessions**. Raindrop Events shows 974 turns in 227 sessions. The organization reached its free plan limit. The [other 32 IDs](traces/raindrop.json) are in Datasets and Thought. The free plan is unchanged.

## Follow a failure through a fix

Start with [a pack exchange](CASES.md#applying-earlier-guidance). A pricing rule from a delivery failure applies to a new feature. Follow a failed test, the repair, two independent agent runs, a later change and a browser receipt.

Try [the missed spelling test](CASES.md#a-missed-spelling-test) for a second example. The guided sessions missed the registered fault, but their inputs exposed another problem. The history includes two product changes and a [Firefox test that failed after a successful first run](docs/HISTORY.md).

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
| Test design | `probe-review`, `plural-recovery` | Compare the same five-input assignment with and without a tip. Separate an untested fault from a new shop defect. |
| Similar names | `power-review`, `choices-firefox-search-choices` | A typo matches a 50 g bar and a 500 g granola. Require the buyer to choose. |
| Test timing | `firefox-history`, `history-firefox-search-choices` | Separate Back from reload. Compare the 40 measured trials with the later three-browser test. |
| Regression checks | The **Retests** tab in the report | Compare 441 pairs of runs by browser and test title. |
| Other outcomes | `cancelled-retry`, `without-edit`, `bilingual-handoff`, `replay-review` | Compare a cancellation, a finding that needs no edit, a language change and an open evaluation question. |

In Thought, select `Joaco-gavernet/serrano-lab`. In Raindrop, select the separate **Serrano Lab** project. Filter for 12 December 2026. Use the [session index](TRACES.md) to match each conversation to the correct feature. The **Session** link opens the whole conversation. Find a specific turn by its number or prompt. A session can link to more than one feature. Count unique session IDs for the project total.

## Verified sample

The [verification result](traces/verified.json) covers **1,006 turns in 237 sessions**, 2,543 tool calls and 7,745 Thought events. The 146 tool errors include 39 expected API rejections in the recorded browser checks. The 295 feature links cover 32 merged pull requests. The [case index](CASES.md) separates failures, changes and checks.

- The main GPT-6.3 Astra session coordinated two GPT-6.2 Sol low product agents and one GPT-6.1 Terra medium product agent. It also dispatched 28 fresh Sol low sessions. Twelve wrote code and 16 selected tests. The sample includes 35 development summaries, 207 scripted turns, 710 browser checks, four price comparisons, 22 regression replays and the 28 first answers. The schedule and span timing are synthetic. Browser results and trial durations include measured times.
- The [initial scenarios](traces/scenarios.js), [shopper cases](traces/shopper.js), [checkout and browser cases](traces/iterations.js) and [wholesale cases](traces/wholesale.js) use actual branch commits. [Records](traces/records.js) produces one canonical JSON record per turn. No private transcripts, customer data, credentials, token estimates or billing data are included.
- The sample ID is `serrano-rsi-01`. Each row in the [turn dataset](https://app.raindrop.ai/datasets?org=6edf683c&project=serrano-lab&dataset=7c3ac0ce-d81b-4300-b1f5-d4b387e60573) has the Thought turn ID. The input is the prompt. The output contains the tool calls, results and answer. The complete record in `metadata.sample_record` and its SHA-256 match Thought byte for byte.
- The [conversation dataset](https://app.raindrop.ai/datasets?org=6edf683c&project=serrano-lab&dataset=5b7c2805-0abf-49ac-8a00-c8cbaf48a57f) uses the external Thought session ID. Each row shows the first request and the last answer. In a CSV export, decode `metadata`, then `metadata.trace` for the 7,125 ordered messages. The top-level `trace` column is empty. In the offline report, select **Read conversation** for the same messages in order.
- The [Events export](https://app.raindrop.ai/events?org=6edf683c&project=serrano-lab) contains 2,497 tool calls and 144 tool errors. Event and conversation IDs match the turn and session IDs. For the 84 live records with a fractional second, read `sample_record.timestamp` for the exact time. Raindrop rounds the event time down to whole seconds. Later cases include `batch`, `case_id`, `phase`, `origin` and `expected_errors`. Use `related_turn_id` for a finding from an earlier release.
- From `checkout-03` onward, filter by `failure_scope`. Use `product` for a development problem, `test` for an incorrect test, `environment` for a stopped runner, `expected` for an intentional rejection, and `injected` for a known fault in a separate copy. Use `coverage` for a set of proposed test inputs that missed a known fault. Use `browser_engine` to compare the same case across engines. For the latest release, `tested_revision` identifies the shop build. Each `baseline_turn_id` points to the earlier run in that browser.
- Each of the 236 other sessions has the main session ID in `parent_session_id` in the stored records in both systems. The native parent columns in Thought stay empty under the append-only ingest policy. The [agent index](CASES.md#agent-handoffs) and the report use the 31 matched start and stop calls for actual spawns. Other sessions are synthetic scenarios.

### Offline review

Run `npm run traces:review` with Node 24 or later. Open `reports/serrano-review.html`. The page makes no network requests until you follow a link.

- Select **Follow a fix** for the pricing example. Select **Missed fault** for the testing example. Open **Compare code versions** for any of the 11 regression pairs.
- In **Test selection** or **Sol trials**, open **Compare answers**. The report matches both sides of each task and run. Three of the eight test-design pairs found one more fault with guidance. Five tied. All six coding pairs tied. The revised spelling tip produced two of the three gains, but both agents still missed the original plural fault.
- Select **Retests** and open **Compare browser runs** to review the same test in the same browser. Compare the assertions and API calls. Use **Save both turns** to export a pair in the displayed order.
- Select **Dataset only** to see the 32 turns outside Events. Use the displayed row ID to find the turn in Raindrop. Use **All turns** to search by keyword, session or ID.
- **Save JSONL** exports the filtered turns. The offline build writes `reports/serrano-rsi-01.jsonl` and `reports/serrano-rsi-01-logs.jsonl`. Join each turn's `id` with the log's `turnId`.
- Run `node traces/dataset.js` to create the original dataset files in `reports/`. The suffixes are `-dataset.jsonl` and `-sessions.jsonl`. The rows are already stored. Run `npm run traces:check` for an offline count. The publisher skips verified turns.

With Playwright and the browsers installed, run `npm run test:review` for Chromium. Append `-- webkit` or `-- firefox` to select another browser. Each run checks 466 pairs, four screen widths, exports and accessibility. These checks run separately from the shop tests.

### Verify the stored copies

Use the separate Serrano Lab project. Export the 12 December 2026 **All events** view as JSON. Export each dataset as CSV. Run the following with the `server-83` SSH profile and the paths to those three files.

```sh
npm ci
npm run traces:verify -- /path/to/events.json /path/to/turns.csv /path/to/sessions.csv --report
```

The verifier checks all Thought events, dataset rows, messages, hashes, tools, native error spans and Git references. It rejects a duplicate, a changed message or a difference from the [recorded Events coverage](traces/raindrop.json). Retain the original exports for comparison after live events expire. The optional `--report` flag rebuilds the indexes and offline files after a successful check.

The VPS GitHub connection could not read the private repository. [The indexer](traces/criteria.js) reads PR metadata with local `gh` and passes it to the Thought analysis service over SSH. It counts only the calls for each branch in mixed sessions. The GitHub credential stays local.

## Release history

| Batch | Added turns | Purpose |
| --- | ---: | --- |
| Initial release | 116 | Parallel work, a 33-turn checkout, mixed features and interrupted sessions |
| `storefront-02` | 65 | Reopened issues, order recovery and the first browser results |
| `checkout-03` | 227 | Delivery costs, price changes, receipts and three browser engines |
| `sol-04` | 17 | Paired first answers and their dispatch records |
| `wholesale-05` | 246 | Quantity edits, weight searches, pack exchanges, shared lists and repeat tests |
| `spelling-06` | 233 | Pack sizes, spelling corrections and 225 browser checks |
| `probes-06` | 20 | Six pairs of independent test designs and a new tip |
| `followup-07` | 37 | Two targeted pairs, a plural search repair and 24 checks |
| `choices-08` | 38 | A choice of similar products, active filters and 33 checks |
| `history-09` | 7 | A failed reload, 40 diagnostic trials, three retests and the release summary |

## Guidance pilot

The [pilot](traces/pilot/README.md) compares six pairs of real Sol low sessions. The orchestrator retrieved three active tips from the Thought server. For each pair the two sessions received the same task. One also received the relevant tip. The [case index](CASES.md#paired-sol-sessions) links each original failure, both new answers and their results. All 12 answers passed all 12 checks on their tasks. The six pairs tied. There was no measured advantage in this small sample.

Use the experiment `serrano-rsi-01-sol-pilot` in Thought, or filter by `batch=sol-04` and `origin=agent-trial` in Raindrop. The pilot uses its own experiment so that deliberate regression failures stay separate. The scheduled dispatch and evaluator logs are synthetic. `agent_ms` records the measured duration of each first answer. The paired sessions use the real turn and session IDs. The [public answers](traces/pilot/answers) contain only the requested code.

## Test selection

The [second study](traces/probes/README.md) compared six pairs of test designs. Each session proposed five inputs. A direct tip helped one answer expose the ambiguity in `Granloa 500 g`. The other five pairs tied. All four initial spelling sessions missed the plural test. The two targeted pairs used revised guidance from Thought. Neither pair caught the registered plural fault. Both guided answers exposed one additional ambiguity. They also suggested two misspelled plurals that failed on the unchanged shop. The extra finding earned no points in the registered study.

Use `origin=agent-probe` in Raindrop. In Thought the three experiments end in `probe-direct`, `probe-nearby` and `probe-revised`. Match `trial_task` and `trial_run`, then compare `trial_side`, `faults_detected` and `missed_faults`. The tips were retrieved from Thought and passed to the selected sessions by the orchestrator. A `source_turn_id` links a new finding to the original answer.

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
- `npm test` runs the offline tests. Run `npm ci`, `npx playwright install chromium firefox webkit` and `npm run test:browser -- --browser=all` to run the browser suite. Each test uses an isolated in-memory shop. The 79 checks per engine include 18 widths and automated accessibility scans of 11 views.
- `npm run traces:browser` writes counts, timings and route results to `.local/browser-<engine>.json`. The [browser index](BROWSERS.md) lists 710 recorded checks from seven sets of browser results, including 441 repeats. The [release summary](traces/release.json) also checks the current 79 paths in each engine. All three engines agreed on status, assertions and the ordered API results. Each made 723 assertions and observed 150 responses. The release summary counts the final suite once. Only the three strengthened reload tests have new individual records from that suite. Firefox used disjoint groups with one worker each in a temporary Playwright container on the same VPS.

Try [a misspelled plural](http://127.0.0.1:4184/?q=granloas+golden+1+kg) or [the ambiguous Power search](http://127.0.0.1:4184/?q=pwoer). The [search guide](docs/SEARCH.md) describes expected choices, active filters and examples of invalid pack sizes.

## VPS

The service runs in Docker Compose under `/opt/serrano-lab`. It uses a persistent order volume and a loopback-only port. `sh ops/deploy.sh` ships the committed shop files and checks service health. It excludes the sample logs and local configuration.

To reopen both tunnels when neither is running, use this command.

```sh
ssh -NT -L 127.0.0.1:4183:127.0.0.1:4183 -L 127.0.0.1:4184:127.0.0.1:4184 server-83
```
