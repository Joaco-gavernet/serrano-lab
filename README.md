# Serrano Lab

[Open the demo shop](http://127.0.0.1:4184/) · [Browse Raindrop](https://app.raindrop.ai/events?org=6edf683c&project=serrano-lab) · [Open Criteria](http://127.0.0.1:4183/criteria/#/features/Joaco-gavernet~serrano-lab~pr-2) · [Match all 30 sessions](TRACES.md)

An independent Spanish wholesale shop and a verified set of sample coding sessions. The project contains 116 turns and 199 tool calls. Of these calls, 43 recorded errors, including expected rejections. Both destinations store the same turn IDs, prompts, answers, models, timestamps, and tool inputs and results. Thought also stores individual hooks and transcript entries, for 705 rows in total.

## What to investigate

| Scenario | Where to start | What to check |
| --- | --- | --- |
| Parallel work | `lead`, `search`, `pricing`, `storage` | Follow the three agent starts to their independent sessions. |
| Extended conversation | `long-checkout` | Follow 33 turns from the first bag through shipping boundaries, a context summary, and regression tests. |
| Mixed work | `mixed-am`, `mixed-pm`, `two-sizes` | Follow a session across features and one feature across sessions. There are 54 links to six real pull requests. Count unique IDs to avoid counting a shared session twice. |
| Failed fixes | `bad-advice`, `flaky-signal` | A faster cache returns a stale price. A port collision looks like a pricing failure. |
| Unresolved cases | `open-cart`, `open-retry` | Test stale state across tabs and the meaning of a retry with reordered cart lines. |
| Other outcomes | `cancelled-retry`, `without-edit`, `bilingual-handoff` | Compare a cancellation, an investigation with no code change and a language change. |

The [session index](TRACES.md) links each run in both products. Select the `Joaco-gavernet/serrano-lab` repository in Thought’s Features view to inspect the three insights and replay pairs. The Criteria board links to the underlying sessions. Search by `serrano-rsi-01` in the raw properties.

## Reproduce a failure and check the repair

Run `npm run regressions` with Node 24 or later. The script changes one condition at a time in temporary copies and runs the same targeted test against the faulty and working versions. The original source and live inventory stay intact.

| Pair | Failure in the isolated copy | Check on the corrected copy |
| --- | --- | --- |
| shipping | Delivery cost $3,500 at exactly $50,000 after discount. | Free delivery at equality. |
| search | Removing accent handling broke unaccented queries. | The original normalization finds the accented label. |
| retry | A repeated order checked stock again and failed. | The stored receipt is returned after a restart. |

[Recorded test evidence](traces/evidence.json) contains the exact commands. The advice and conversations are scripted. The three pairs compare code versions and do not measure a model’s response to advice. The player reads Claude-format transcripts, so these six synthetic test sessions appear under Claude Code. Their model metadata is Sol low. No Claude model ran.

## Data and verification

The main GPT-6.3 Astra session coordinated two GPT-6.2 Sol low agents and one GPT-6.1 Terra medium agent. Seven turns summarize real development work. Another 103 turns are scenarios and six are test replays. The development summaries preserve the source session IDs. Timing is simulated. No raw private transcripts, customer data, model billing or token estimates are included.

- [Scenarios](traces/scenarios.js) define the fixture, actual branch commits, sample prompts and copy-safe logs. [Records](traces/records.js) produces a single canonical JSON record per turn.
- Raindrop uses the dedicated `serrano-lab` project. The event ID is the Thought turn ID. `convo_id` is the external session ID. The `sample_record` and `sample_sha256` properties are also on Thought’s prompt hook.
- Run `npm run traces:check` for an offline count. The publisher has a guard against resending the verified set. It keeps credentials outside the repository.
- To verify live data, export all matching traces as JSON from the Raindrop project with December 12, 2026 included. Run `npm run traces:verify -- /path/to/export.json` from a machine with the `server-83` SSH profile. It compares every Thought row, the exported records, IDs, content, timestamps, counts, errors and hashes. [Verification result](traces/verified.json)
- The VPS GitHub connection could not read the private repository. [The indexer](traces/criteria.js) reads PR metadata with local `gh` and passes it to the deployed Thought analysis service over SSH. It uses branch-specific tool counts for mixed sessions. No GitHub credential is sent to the server.

## Store

The 24 entries use names from [Serrano Mayorista](https://www.instagram.com/serranomayorista/) and its [Productos collection](https://www.instagram.com/stories/highlights/17886646734683407/). [Each item links to its source](lib/products.js). Published package sizes are used for Granola Golden, Granola Power and Barra Power. The other bulk products use a sample 1 kg unit. Prices in ARS, availability, terms, delivery and payment outcomes are simulated. The shop never charges or ships an order.

Run `npm start` with Node 24 or later for the local store, or `npm test` for the offline suite. The shop and tests use Node built-ins. Only trace publishing needs the development SDK installed by `npm ci`. SQLite keeps orders and stock in `data/orders.sqlite`.

The VPS runs a separate Docker Compose service in `/opt/serrano-lab` with a persistent volume and a loopback-only port. To reopen both tunnels when neither is running, use the following command.

```sh
ssh -NT -L 127.0.0.1:4183:127.0.0.1:4183 -L 127.0.0.1:4184:127.0.0.1:4184 server-83
```

For a checkout test, add one bag of castañas de cajú, choose delivery to 1900 and use MAYOR10. The total is $19,880. Select a timeout, then an approved payment. Only approval reduces the stock.
