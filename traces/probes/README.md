# Picking useful tests

This follow-up measures the test inputs a small model chooses. It uses the [same shop revision](https://github.com/Joaco-gavernet/serrano-lab/commit/ac16e02d64e144a6d6e12e7ff4079b3ba293b6a5) in each condition. The first pilot asked for code. All of its pairs tied.

## Plan fixed before dispatch

Use the [requests and randomized order](plan.json) as written. Each of the twelve fresh GPT-6.2 Sol low sessions receives one task and a five-input budget. Sessions have no files, tools, other answers, or scoring rules. Preserve the first response even if it is invalid. Do not retry. Interpret responses only as JSON.

There are two independent pairs per task. In each pair one session receives the bare task. The other receives one active tip from Thought, prefixed with `[thought]`. One pair uses a tip from the same feature. The other uses a tip from a related feature. The orchestrator fetched the tips and supplies them manually. A related tip can still be useful.

The schedule uses a random order for the pairs within each task, a random order within each pair and a random task order within each wave. In this draw all three tasks have the same sequence of conditions. The direct pairs run first, with the bare task first. The related pairs run second, with guidance first. Time and order can affect the comparison.

## Scoring

The [scorer](checks.js) runs the proposed inputs through three real store functions and twelve isolated copies. Each copy has one changed expression. A control example must distinguish each fault before scoring starts. No faulty code runs in the deployed shop. The agent supplies no code.

Count one point per distinct changed copy whose output differs from the original on at least one input. Compare structured return values, including returned lines and error messages. The score is zero to four per answer. Wrong format or an input outside the task limits gives zero for the entire answer. The primary measure is the difference in distinct faults detected within each pair. Report wins, losses and ties separately for direct and related advice. Also record whether each answer detected all four faults. Each pair is a descriptive example. These repeated faults cannot measure general model performance or retail conversion.
