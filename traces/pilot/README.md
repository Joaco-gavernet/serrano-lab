# Sol guidance pilot

The pilot uses three small shop tasks. Each task has two pairs of fresh Sol low sessions. In each pair, one session gets the task alone. The other also gets one active insight read from the Thought server for this repository. A random draw sets the order within each pair. Both sessions start without prior conversation, files or tools. Each gets the same output instruction.

> Return only the JavaScript source. No Markdown, explanation, tools or file access.

The [prompts and advice](tasks.json), [order of runs](schedule.json) and [36 checks](checks.js) are fixed before the first attempt. Tests are hidden from the agents. A trial passes if all twelve checks pass and the function preserves its inputs. Keep every first response. Do not retry a failed answer or use it in the shop.

The primary measure is the number of pairs in which only one side passes. Report ties and individual failures. Two pairs per task provide examples for investigation. They cannot establish a general effect of guidance or a change in conversion.

## Observed result

All 12 first answers passed all 12 checks for their task. There were six ties, zero wins for guidance and zero wins for the task alone. The 144 checks include repeated cases. They are not independent trials. These small, clearly specified tasks did not distinguish the two conditions.

| Task | Task alone | Task and guidance | Ties |
| --- | ---: | ---: | ---: |
| Cart identity after a retry | 2/2 | 2/2 | 2 |
| Net savings on free delivery | 2/2 | 2/2 | 2 |
| Correction of a misspelt word | 2/2 | 2/2 | 2 |

Run `node traces/pilot/evaluate.js` to score the [first answers](answers) again. Compare the output with [the recorded results](results.json). The [session metadata](sessions.json) keeps the model session and turn IDs, start time, recorded response duration and hashes of the request and public answer. Each request consists of the task, the optional paragraph starting with `[thought]` and the output instruction. Blank lines separate those parts. The instruction is identical for both sides. The answer hash excludes the file's final newline.

Each session used GPT-6.2 Sol low. The orchestrator read the active advice from Thought and inserted it into the selected requests. This tests the advice under controlled conditions. It does not test automatic selection or delivery of advice. The evaluator ran after all answers were in. No participant could see the hidden tests or another answer.
