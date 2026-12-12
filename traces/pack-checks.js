// Check every offered size exchange against the real order quote, independently
// of the browser's estimate. No inventory or payments are involved.
import assert from 'node:assert/strict';
import { products } from '../lib/products.js';
import { quote } from '../lib/checkout.js';
import { goldenSwap, suggestPack } from '../public/terms.js';
import { lines } from '../public/cart-state.js';

const halves = products.find((p) => p.sku === 'G05');
const kilos = products.find((p) => p.sku === 'G10');
const additions = [null, ...products.filter((p) => p.stock > 0 && p !== halves && p !== kilos)];
export function comparePacks(delivery, coupon) {
  const summary = {
    delivery,
    coupon: coupon || null,
    carts: 0,
    quotes: 0,
    swaps: 0,
    partial: 0,
    withheld: 0,
    extras: 0,
  };
  function calculate(cart) {
    summary.quotes++;
    return quote(products, { items: lines(cart), delivery, postalCode: '1900', coupon });
  }
  function check(cart) {
    const original = calculate(cart);
    summary.carts++;
    const extra = suggestPack(products, cart, delivery, coupon);
    if (extra) {
      const next = calculate({ ...cart, [extra.sku]: (cart[extra.sku] ?? 0) + 1 });
      assert.equal(next.shipping, 0);
      assert.equal(original.total - next.total, extra.saving);
      assert(extra.saving > 0);
      summary.extras++;
    }
    const possible = Math.min(Math.floor(cart.G05 / 2), kilos.stock - (cart.G10 ?? 0));
    let best = null;
    for (let pairs = 1; pairs <= possible; pairs++) {
      const next = { ...cart, G05: cart.G05 - 2 * pairs, G10: (cart.G10 ?? 0) + pairs };
      if (!next.G05) delete next.G05;
      assert.equal((next.G05 ?? 0) + 2 * next.G10, cart.G05 + 2 * (cart.G10 ?? 0));
      const saving = original.total - calculate(next).total;
      if (saving > (best?.saving ?? 0)) best = { pairs, saving };
    }
    assert.deepEqual(goldenSwap(products, cart, delivery, coupon), best, JSON.stringify(cart));
    if (best) {
      summary.swaps++;
      if (best.pairs < possible) summary.partial++;
    } else if (possible) summary.withheld++;
  }
  for (let half = 2; half <= halves.stock; half++) {
    for (const whole of [0, 1, kilos.stock - 1, kilos.stock]) {
      for (const added of additions)
        check({ G05: half, ...(whole ? { G10: whole } : {}), ...(added ? { [added.sku]: 1 } : {}) });
    }
  }
  return summary;
}
export const sweep = () =>
  ['pickup', 'ship'].flatMap((type) => [undefined, 'MAYOR10'].map((coupon) => comparePacks(type, coupon)));
if (import.meta.main) console.log(JSON.stringify(sweep(), null, 2));
