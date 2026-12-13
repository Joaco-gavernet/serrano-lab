# AGENTS.md

Serrano Lab is a small Spanish wholesale shop (Node, no framework) used to try
**Criteria**: it records what coding agents do, learns from finished features
(merged pull requests) and, on the first prompt of a new session, gives the
agent the context that made similar tasks cheap before.

Agents working here (Claude Code, Codex): read this file whole first.

## Working on the shop

- `npm start` runs the shop on http://127.0.0.1:4184/.
- `npm test` runs the unit tests (`node --test test/*.test.js`). Run them before
  you call a change done.
- `npm run test:browser` runs the Playwright checks (needs `npx playwright install`).
- Product data, cases and history: README.md, CASES.md, docs/.

## The Criteria loop

Every change goes through a branch and a pull request against `main`:

1. Create a branch for the task (`git switch -c <short-name>`).
2. Make the change, run `npm test`, commit and push the branch.
3. Open a pull request (`gh pr create --fill`) and tell the user its link.
4. **Wait** until the user says the pull request is merged (or merge it if the
   user asks you to: `gh pr merge --squash`).
5. Once it is merged, run:

   ```sh
   criteria analyze --min-split 3 --min-leaf 2
   ```

   It syncs this repo's pull requests with the recorded sessions and rebuilds
   the groups and insights (a few minutes; it calls a model). Show the user
   its summary and the link it prints.

Rules:

- Run `criteria analyze` only in this repository, only after a merge, and
  always with `--min-split 3 --min-leaf 2`. Never with `--repo`.
- Never call the Criteria API with curl and never print or copy the token in
  `~/.criteria/config.json`.
- If `criteria analyze` answers 409 an analysis is already running: wait a
  minute and run it again.
- Extra context added to the first prompt of a session comes from Criteria
  (earlier work on this repo): use it, and tell the user which parts you used.
