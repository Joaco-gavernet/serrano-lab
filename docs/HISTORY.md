# Reload after Back in Firefox

The new choice test passed during the focused search checks. The full Firefox run then failed at line 49 of the [original test](https://github.com/Joaco-gavernet/serrano-lab/blob/90f6e5998325f9d1d336c29568ccfc40257b3145/e2e/search-choices.spec.js#L49). The test clicked the only option, went back and immediately reloaded. It expected one button and got none. The first six groups passed. Group seven had nine passes and one failure. Group eight had not started.

## Reproduction

Run `node traces/history-check.js` with the Playwright Firefox browser installed. The check starts an isolated shop with an in-memory database. It alternates 20 immediate reloads with 20 reloads after the original query and option are visible. It reuses one page. Results can vary with timing.

The [observed sequence](../traces/history.json) stores the unique page states in `table`. The zero-based indexes in `order` retain all 40 observations in their original order. The first immediate reload returned to the accepted Golden pack even though Playwright reported the search URL after Back. The product page had no option button because the pack was already selected. The other 19 immediate runs and all 20 confirmed runs showed the search. The experiment began with an immediate reload. It cannot distinguish a cold start from other timing effects.

## Repair

Check the original text and the option after Back. Then reload and check both again. The test checks two separate actions. It uses no delay and makes no change to the shop. A failure to restore the search now fails at the exact action that lost it.
