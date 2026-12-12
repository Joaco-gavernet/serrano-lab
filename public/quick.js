import { $, pesos, label, openDialog } from './ui.js';
import { parseQuickOrder } from './quick-order.js';

export function quickOrder(products, basket, openCart) {
  function preview() {
    const { items, errors } = parseQuickOrder($('paste').value, products(), basket.cart);
    $('paste-error').textContent = errors.join('\n');
    $('paste').setAttribute('aria-invalid', String(Boolean(errors.length)));
    let total = 0;
    const rows = items.map(({ sku, quantity }) => {
      const p = products().find((p) => p.sku === sku);
      total += p.price * quantity;
      return `<p><span>${quantity} × ${label(p)}</span><b>${pesos(p.price * quantity)}</b></p>`;
    });
    $('preview').innerHTML = items.length
      ? rows.join('') + `<p><span>Se suma al pedido</span><b>${pesos(total)}</b></p>`
      : '';
    return items;
  }
  $('paste').oninput = preview;
  $('example').onclick = () => {
    $('paste').value = 'ANP\t2\nCAJ\t1';
    preview();
    $('paste').focus();
  };
  $('download').onclick = () => {
    const list = [
      'SKU;Producto;Presentación;Precio ARS;Unidades disponibles',
      ...products().map((p) => [p.sku, p.name, p.unit, p.price, p.stock].join(';')),
    ];
    const link = document.createElement('a');
    link.download = 'serrano-precios-demo.csv';
    link.href = URL.createObjectURL(
      new Blob(['\uFEFF' + list.join('\r\n')], { type: 'text/csv;charset=utf-8' }),
    );
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  $('quick-form').onsubmit = async (e) => {
    e.preventDefault();
    if ($('add-list').disabled) return;
    const items = preview();
    if (!items.length) {
      $('paste').focus();
      return;
    }
    $('add-list').disabled = true;
    try {
      if (await basket.change(items)) {
        $('paste').value = '';
        openCart();
      } else preview();
    } finally {
      $('add-list').disabled = false;
    }
  };
  return () => {
    if ($('paste').value) preview();
    else {
      $('paste-error').textContent = '';
      $('preview').replaceChildren();
      $('paste').removeAttribute('aria-invalid');
    }
    openDialog('quick');
  };
}
