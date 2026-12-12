import { $, label, pesos, photo, toast } from './ui.js';
import { lines } from './cart-state.js';
import { goldenSwap, suggestPack } from './terms.js';

// Publish one choice. When both lower the bill, prefer the larger saving.
// On a tie, prefer the same weight over adding another product.
export function showOffer(products, basket, delivery, coupon) {
  const extra = suggestPack(products, basket.cart, delivery, coupon);
  const swap = goldenSwap(products, basket.cart, delivery, coupon);
  const useSwap = swap && (!extra || swap.saving >= extra.saving);
  const box = $('offers');
  box.replaceChildren();
  if (!useSwap && !extra) return;
  const expected = lines(basket.cart);
  const p = products.find((item) => item.sku === (useSwap ? 'G10' : extra.sku));
  const benefit = useSwap
    ? 'Ahorrá ' + pesos(swap.saving) + ' con el mismo peso'
    : extra.saving
      ? 'Ahorrá ' + pesos(extra.saving) + ' en total con envío gratis'
      : 'Llegá al mínimo con una unidad más';
  const detail = useSwap
    ? p.name +
      ' · <span class="pack-pair">' +
      2 * swap.pairs +
      ' × 500 g</span> por <span class="pack-pair">' +
      swap.pairs +
      ' × 1 kg</span>'
    : label(p) + ' · ' + pesos(p.price);
  const changes = useSwap
    ? [
        { sku: 'G05', quantity: -2 * swap.pairs },
        { sku: 'G10', quantity: swap.pairs },
      ]
    : [{ sku: p.sku, quantity: 1 }];
  const action = useSwap ? 'Cambiar' : 'Agregar';
  box.innerHTML = `<aside id="${useSwap ? 'swap-pack' : 'suggest-pack'}" aria-label="Sugerencia para tu pedido">
   ${photo(p)}
   <div><strong>${benefit}</strong><span>${detail}</span></div>
   <button class="outline" type="button" aria-label="${action} ${label(p)}">${action}</button>
 </aside>`;
  box.querySelector('button').onclick = async (e) => {
    e.currentTarget.disabled = true;
    if (!(await basket.change(changes, expected))) return;
    $('lines')
      .querySelector('[data-sku="' + p.sku + '"][data-delta="-1"]')
      ?.focus();
    if (useSwap) {
      const after = lines(basket.cart);
      const undo = changes.map(({ sku, quantity }) => ({ sku, quantity: -quantity }));
      toast('Cambiaste los envases de Granola Golden.', 'Deshacer', async () => {
        if (await basket.change(undo, after)) $('swap-pack')?.querySelector('button').focus();
      });
    }
  };
}
