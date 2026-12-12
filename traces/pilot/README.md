# Sol guidance pilot

The pilot uses three small shop tasks. Each task has two pairs of fresh Sol low sessions. In each pair, one session gets the task alone. The other also gets one active insight read from the Thought server for this repository. A random draw sets the order within each pair. Both sessions start without prior conversation, files or tools. Each gets the same output instruction.

> Return only the JavaScript source. No Markdown, explanation, tools or file access.

The [prompts and advice](tasks.json), [order of runs](schedule.json) and [36 checks](checks.js) are fixed before the first attempt. Tests are hidden from the agents. A trial passes if all twelve checks pass and the function preserves its inputs. Keep every first response. Do not retry a failed answer or use it in the shop.

The primary measure is the number of pairs in which only one side passes. Report ties and individual failures. Two pairs per task provide examples for investigation. They cannot establish a general effect of guidance or a change in conversion.
