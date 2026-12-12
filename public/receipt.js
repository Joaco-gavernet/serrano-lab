import { $, icon, label, pesos } from './ui.js';

export const row = (title, amount) => `<div><span>${title}</span><b>${amount}</b></div>`;

export function summary({ subtotal, discount, shipping, total }, delivery) {
  return (
    row('Subtotal', pesos(subtotal)) +
    (discount ? row('Descuento del 10%', '−' + pesos(discount)) : '') +
    row(delivery === 'ship' ? 'Envío' : 'Retiro', shipping ? pesos(shipping) : 'Gratis') +
    row('Total', pesos(total))
  );
}

export function showReceipt(last, confirmed, product, repeat) {
  const available = [];
  let limited = false;
  const items = last.items
    .map(({ sku, unitPrice, quantity }) => {
      const p = product(sku);
      const remaining = Math.min(p.stock, quantity);
      if (remaining) available.push({ sku, quantity: remaining });
      let note = '';
      if (remaining < quantity) {
        limited = true;
        note =
          '<small>' +
          (remaining ? 'Quedan ' + remaining + ' para repetir' : 'Sin stock para repetir') +
          '</small>';
      }
      const title =
        label(p) + '<small>' + sku + ' · ' + quantity + ' × ' + pesos(unitPrice) + '</small>' + note;
      return row(title, pesos(unitPrice * quantity));
    })
    .join('');
  $('confirmation').innerHTML = `<div class="receipt">
    ${confirmed ? icon('check') : icon('refresh')}
    <h3>${confirmed ? 'Pedido confirmado' : 'Tu último pedido'}</h3>
    <p>Pedido de prueba #${last.id.slice(0, 8)}</p>
    <p class="hint">No se realizó ningún cobro ni envío.</p>
    <div class="receipt-items">${items}</div>
    <div class="receipt-totals">${summary(last, last.delivery)}</div>
    ${
      available.length
        ? `<button class="primary full" id="again">${icon('refresh')} ${limited ? 'Repetir solo lo disponible' : 'Repetir pedido'}</button>
      <p class="hint">Vas a revisar los precios actuales antes de confirmar.</p>`
        : ''
    }
    <a href="#tienda" data-catalog class="text">Volver a la tienda</a>
  </div>`;
  if (available.length)
    $('again').onclick = async () => {
      $('again').disabled = true;
      await repeat(available);
    };
}
