import { $, pesos, label, openDialog, downloadCsv } from './ui.js';
import { parseQuickOrder, readFragment } from './quick-order.js';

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
    downloadCsv('serrano-precios-demo.csv', list);
  };
  $('import').onclick = () => $('list-file').click();
  $('list-file').onchange = async (event) => {
    const [file] = event.target.files;
    if (!file) return;
    event.target.value = '';
    const alert = $('paste-error');
    if (!/\.(csv|tsv|txt)$/i.test(file.name)) {
      alert.textContent = 'Elegí un archivo CSV, TSV o TXT con códigos y cantidades.';
      return;
    }
    if (file.size > 16384) {
      alert.textContent = 'El archivo es demasiado grande. Elegí uno de hasta 16 KB.';
      return;
    }
    const controls = [$('add-list'), $('import'), $('example'), $('paste')];
    for (const el of controls) el.disabled = true;
    try {
      const text = (await file.text()).trim();
      if (!text) {
        alert.textContent = 'El archivo está vacío.';
        return;
      }
      $('paste').value = [$('paste').value.trimEnd(), text].filter(Boolean).join('\n');
      preview();
    } catch {
      alert.textContent = 'No se pudo leer el archivo. Probá con otro o pegá la lista.';
    } finally {
      for (const el of controls) el.disabled = false;
    }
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
  return (hash) => {
    const shared = hash ? readFragment(hash, products().length) : null;
    const draft = $('paste').value.trim();
    const conflict = shared && draft && draft !== shared;
    const received = !!shared && !conflict;
    $('quick-title').textContent = received ? 'Lista compartida' : 'Pedido rápido';
    $('quick-info').hidden = received;
    $('shared-info').hidden = !received;
    if (received) $('paste').value = shared;
    if ($('paste').value) preview();
    else {
      $('paste-error').textContent = '';
      $('preview').replaceChildren();
      $('paste').removeAttribute('aria-invalid');
    }
    if (hash && !shared) $('paste-error').textContent = 'El enlace no es válido. Pedí una lista nueva.';
    if (conflict)
      $('paste-error').textContent =
        'Tenés un borrador sin agregar. Terminá tu lista y volvé a abrir el enlace.';
    openDialog('quick');
  };
}
