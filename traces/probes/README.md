# Picking useful tests

This follow-up measures the test inputs a small model chooses. It uses the [same shop revision](https://github.com/Joaco-gavernet/serrano-lab/commit/ac16e02d64e144a6d6e12e7ff4079b3ba293b6a5) in each condition. The first pilot asked for code. All of its pairs tied.

## Plan fixed before dispatch

Use the [requests and randomized order](plan.json) as written. Each of the twelve fresh GPT-6.2 Sol low sessions receives one task and a five-input budget. Sessions have no files, tools, other answers, or scoring rules. Preserve the first response even if it is invalid. Do not retry. Interpret responses only as JSON.

There are two independent pairs per task. In each pair one session receives the bare task. The other receives one active tip from Thought, prefixed with `[thought]`. One pair uses a tip from the same feature. The other uses a tip from a related feature. The orchestrator fetched the tips and supplies them manually. A related tip can still be useful.

The schedule uses a random order for the pairs within each task, a random order within each pair and a random task order within each wave. In this draw all three tasks have the same sequence of conditions. The direct pairs run first, with the bare task first. The related pairs run second, with guidance first. Time and order can affect the comparison.

## Scoring

The [scorer](checks.js) runs the proposed inputs through three real store functions and twelve isolated copies. Each copy has one changed expression. A control example must distinguish each fault before scoring starts. No faulty code runs in the deployed shop. The agent supplies no code.

Count one point per distinct changed copy whose output differs from the original on at least one input. Compare structured return values, including returned lines and error messages. The score is zero to four per answer. Wrong format or an input outside the task limits gives zero for the entire answer. The primary measure is the difference in distinct faults detected within each pair. Report wins, losses and ties separately for direct and related advice. Also record whether each answer detected all four faults. Each pair is a descriptive example. These repeated faults cannot measure general model performance or retail conversion.

## Results from the first twelve sessions

[Registration](https://github.com/Joaco-gavernet/serrano-lab/commit/075e59d92e7f7a86a05e9567ddf505724a992371) preceded all the answers. Each score is the number of distinct faults revealed out of four.

| Task | Tip source | Task alone | Task and tip | Difference |
| --- | --- | ---: | ---: | ---: |
| Import | Direct | [4](answers/01.json) | [4](answers/05.json) | 0 |
| Spelling | Direct | [2](answers/02.json) | [3](answers/06.json) | +1 |
| Exchanges | Direct | [4](answers/03.json) | [4](answers/04.json) | 0 |
| Import | Related | [4](answers/12.json) | [4](answers/07.json) | 0 |
| Spelling | Related | [2](answers/10.json) | [2](answers/09.json) | 0 |
| Exchanges | Related | [4](answers/11.json) | [4](answers/08.json) | 0 |

One win, two ties and no losses for the direct tip. Three ties for related tips. Eight answers detected all four faults. All 12 met the format limits. The 60 inputs included 49 distinct inputs. Repeated tests across sessions do not represent independent new faults.

The extra detection came from `Granloa 500 g`. This spelling could refer to Golden or Power. The faulty version suggested the first match. The correct shop offered neither. All four spelling sessions missed the plural case. The store's [catalog test](../../test/catalog.test.js) independently checked letter swaps in every product name and caught that error.

Run `node traces/probes/evaluate.js` to regenerate [results.json](results.json). Each entry gives the input, the actual shop output and the outputs of all changed copies that differed. The [session metadata](sessions.json) gives the real turn ID, model session ID, time, hash of the scheduled request and hash of the public answer. The final file newline is excluded from the answer hash.

The [new search guide](../../docs/SEARCH.md) follows from the four missed plural cases. Its follow-up uses the same underlying task and faults. Keep those results separate from the first twelve.

## Follow-up plan

The [revised tip and run order](revision.json) are fixed before the next four sessions. Retrieve the active tip from Thought and confirm its text against the guide before use. The spelling task, five-query limit, model and four faults stay the same. Run two new pairs. The first pair has a random order. The second reverses it. Keep the first response. Record the prior missed plural fault as the primary outcome of this follow-up and total detections as a secondary measure. This is a targeted exercise based on a known error. It cannot measure performance on unseen tasks.

## Targeted follow-up

The [fixed order and search guide](https://github.com/Joaco-gavernet/serrano-lab/commit/19eb4a1603d3f4a520bd5c2f8428ac465d1505fd) preceded these four new sessions. The orchestrator read the text from the active Thought insight and checked it against the registered tip. The [session record](followup.json) contains that insight ID.

| Pair | Task alone | With revised tip | Plural fault caught | Other change |
| --- | ---: | ---: | --- | --- |
| 1 | [2](answers/13.json) | [3](answers/14.json) | Neither | Only the guided session detected the ambiguous name |
| 2 | [2](answers/16.json) | [3](answers/15.json) | Neither | Only the guided session detected the ambiguous name |

Both pairs tied on the primary outcome. No answer exposed the original plural fault. Both guided answers detected one more fault on the secondary measure. The suggestion `pwoer` can mean a bar or a granola. The shop must show no correction.

The guided sessions proposed two new inputs, `granloas golden 1 kg` and `granoals golden 1 kg`. The original and all four changed copies missed the same correction. This is a separate product problem. It earns no credit under the registered rules. An independent check against the intended product is necessary when the original and changed copies share the same error.

Run `node traces/probes/evaluate.js --follow-up` for [the recorded results](followup-results.json). The [test fixture](fixture/objects.txt) pins the four unmodified files from the registered shop revision. Tests compare their Git object IDs before scoring. The live shop can change without altering the original measurements.

## From a missed test to two shop changes

[Repair the plural searches](https://github.com/Joaco-gavernet/serrano-lab/pull/30) and [let buyers choose between two similar products](https://github.com/Joaco-gavernet/serrano-lab/pull/31) are separate changes. The first preserves the intended weight across all 93 new alias swaps. The second shows product choices for an ambiguous spelling without choosing for the buyer. The original experiment and scores stay on the original revision. [Open the sequence in both systems](../../CASES.md#a-missed-spelling-test).

A later Firefox run failed after Back followed by immediate reload. The [test repair](../../docs/HISTORY.md) keeps the 40 observed states and checks each action separately.
