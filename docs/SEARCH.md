# Search examples for shop testers

For every spelling correction, check the name and pack size after acceptance. Also check the original search after the buyer goes back. A search result is a suggestion. It must never add an item to the cart.

| Enter | Expected behavior |
| --- | --- |
| `cranola golden ½ kg` | Offer Granola Golden 500 g. Keep the 1 kg pack out of the results. |
| `Granloa 500 g` | Let the buyer choose between Golden and Power. Both are 500 g granolas. |
| `barar power x50g` | Offer only Barra Power 50 g. |
| `Castañas de cjaú 1 kg` | An error in the last word still leaves the first word available for normal processing. |
| `Catsañas de cajú 1 kg` | Offer Castañas de cajú 1 kg. This time the spelling error is inside the plural. |
| `G06 500 g` | Show no suggestion. Do not guess an SKU. |

A search for `castañas` normally becomes `castana` for comparison. A typo in the plural can prevent that conversion. Check both the normalized word and the original spelling. The [first four spelling sessions](../traces/probes/README.md) all missed this case. Six of 269 transpositions failed in the initial catalog check.

## Guidance for test authors

Test adjacent letter swaps inside a plural word that search converts to singular. Include a requested pack and a spelling shared by two products. Expect no suggestion for an ambiguous name.

## What the next four sessions found

The two guided replies tried `granloas golden 1 kg` and `granoals golden 1 kg`. The old shop offered no correction for either input. A test of 93 adjacent swaps in known plural forms and cashew aliases found 77 misses. The shop now recovers the correct pack in all 93 cases and the original 269 cases. It still offers no single correction for `pwoer` or `granloas 500 g`. Each search can refer to two items.

The new examples exposed a separate problem. All four sessions still missed the original test fault in `castañas`. Their original scores remain unchanged.

## When two products match

Try [a misspelling of Power](http://127.0.0.1:4184/?q=pwoer). The original query stays in the box. A single correction would be unsafe. The buyer can choose a 50 g bar or a 500 g granola. Only **Agregar** changes the order. Back restores the original search.

[Only one 500 g alternative meets the price limit](http://127.0.0.1:4184/?q=granloas+500+g&peso=500+g&hasta=6000). Confirm that the buyer can select Golden and both filters remain active. [Three almonds are available](http://127.0.0.1:4184/?q=almndra&stock=1&orden=price-asc) in the sample catalog. With the stock filter off, the fourth shows **Sin stock**. The sample stock can change after a test purchase.
