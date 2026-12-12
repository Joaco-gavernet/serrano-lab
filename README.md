# Serrano Lab

[Shop](http://127.0.0.1:4184/) · [Case index](CASES.md) · [Session index](TRACES.md) · [Raindrop](https://app.raindrop.ai/events?org=6edf683c&project=serrano-lab) · [Thought / Criteria](http://127.0.0.1:4183/criteria/#/features/Joaco-gavernet~serrano-lab~pr-10)

A Spanish wholesale storefront with simulated purchases and reproducible development traces. The private sample project uses the same turn IDs, prompts, responses, model labels, timestamps, tool inputs and results in both systems.

## Follow a failure through a fix

Start with the first row of the [case index](CASES.md). Two tabs overwrite a cart. Follow the initial report, a failed fix, [the change](https://github.com/Joaco-gavernet/serrano-lab/pull/10), then the browser check. The second row tracks a retry that puts the same order lines in a different sequence.

| Investigation | Sessions | What to look for |
| --- | --- | --- |
| Parallel work | `lead`, `search`, `pricing`, `storage` | Follow three agent starts. All four sessions resume later. |
| One long feature | `long-checkout` | Follow 33 turns from pickup to shipping thresholds, a summary and regression tests. |
| Context switches | `mixed-am`, `mixed-pm`, `two-sizes` | One session touches several features. Several sessions change the same feature. |
| Misleading results | `bad-advice`, `flaky-signal` | A faster cache returns a stale price. A port conflict looks like a price error. |
| Recovery | `shop-lost-receipt`, `shop-stock-race`, `shop-late-quote` | A response goes missing, a second buyer takes the last pack and an old quote arrives late. |
| Test failures | `checkout-debug`, `keyboard-review` | Separate a defect from an assertion that ran too early. |
| Other outcomes | `cancelled-retry`, `without-edit`, `bilingual-handoff`, `replay-review` | Compare a cancellation, a finding that needs no edit, a language change and an open evaluation question. |

In Thought, select `Joaco-gavernet/serrano-lab`. In Raindrop, select the separate **Serrano Lab** project. Filter for 12 December 2026. Use the [session index](TRACES.md) to match each conversation to the correct feature. A session can have more than one link. Count unique session IDs for the project total.

## Verified sample

The [verification result](traces/verified.json) covers **181 turns in 64 sessions**, 354 tool calls and 1,233 Thought events. The 61 tool errors include expected rejections. The 94 session links cover 13 merged pull requests. The [case index](CASES.md) separates verified failures, changes and checks.

- The main GPT-6.3 Astra session coordinated two GPT-6.2 Sol low agents and one GPT-6.1 Terra medium agent. Eleven turns summarize work in those sessions. They retain the real session IDs. The remaining turns include 124 scripted scenarios, 32 browser checks and 14 test replays. The schedule and span timing are synthetic. The browser evidence includes measured times.
- The [initial scenarios](traces/scenarios.js) and [shopper cases](traces/shopper.js) use actual branch commits. [Records](traces/records.js) produces one canonical JSON record per turn. No private transcripts, customer data, credentials, token estimates or billing data are included.
- `serrano-rsi-01` is the dataset. The Raindrop event ID matches the Thought turn ID. The Raindrop conversation ID matches the Thought external session ID. Both store `sample_record` and `sample_sha256`. Later cases also expose `batch`, `case_id`, `phase`, `origin`, and `expected_errors`. `related_turn_id` points to a finding from a previous release.
- Run `npm run traces:check` for an offline count. A verified prefix is immutable. The publisher checks each response and skips previously acknowledged records.
- To verify the live copy, export all matching traces as JSON from the Raindrop **All events** view. Include 12 December 2026. Run `npm run traces:verify -- /path/to/export.json` with the `server-83` SSH profile. The verifier compares all Thought rows and the exported records, including hashes, tools, error spans and Git references. Add `--report` to regenerate the indexes after validation.
- The VPS GitHub connection could not read the private repository. [The indexer](traces/criteria.js) reads PR metadata with local `gh` and passes it to the Thought analysis service over SSH. It counts only the calls for each branch in mixed sessions. The GitHub credential stays local.

## Reproduce and evaluate

Run `npm run regressions` with Node 24 or later. The script creates a copy with a single fault and runs the same targeted test on the faulty and corrected versions. It uses temporary files and leaves the running service intact. See the [commands and expected results](traces/evidence.json). The seven pairs cover discount thresholds, accents, repeated orders, line order, unit prices, import limits and cart identity.

The replay viewer reads Claude-format transcripts. These synthetic test sessions appear under Claude Code with Sol low in their model metadata. No Claude model ran. The pairs compare code versions. They provide no evidence of model improvement or a change in sales.

## Shop

The 24 entries use product names from [Serrano Mayorista](https://www.instagram.com/serranomayorista/) and its [Productos collection](https://www.instagram.com/stories/highlights/17886646734683407/). [Each item links to its source](lib/products.js). Published package sizes are used for Granola Golden, Granola Power and Barra Power. Other bulk products use a sample 1 kg pack. The [photographs are generated illustrations](docs/PHOTOS.md). Prices in ARS, availability, terms, delivery and payments are simulated. The shop never charges or ships an order.

Search by product, code, category or weight. Compare unit prices, save favorites, or paste a spreadsheet in **Pedido rápido**. To try payment recovery, add one bag of castañas de cajú, choose delivery to 1900 and use MAYOR10. The total is $19,880. Select a timeout and then an approved payment. Only approval reduces stock.

- `npm start` runs the shop with Node and SQLite. The database is in `data/orders.sqlite`.
- `npm test` runs the offline tests. For browser tests run `npm ci`, `npx playwright install chromium` and `npm run test:browser`. The browser suite uses a separate in-memory shop per test. It includes 12 widths and accessibility checks.
- `npm run traces:browser` writes counts, timings and route results to `.local/browser.json`. Review the data before adding a new batch. The [original browser evidence](traces/browser.json) stays fixed.

## VPS

The service runs in Docker Compose under `/opt/serrano-lab`. It uses a persistent order volume and a loopback-only port. `sh ops/deploy.sh` ships the committed shop files and checks service health. It excludes the sample logs and local configuration.

To reopen both tunnels when neither is running, use this command.

```sh
ssh -NT -L 127.0.0.1:4183:127.0.0.1:4183 -L 127.0.0.1:4184:127.0.0.1:4184 server-83
```
