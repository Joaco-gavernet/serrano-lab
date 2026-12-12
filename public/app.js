import { selectProducts } from './catalog.js';
import { illustration } from './art.js';

const $ = (id) => document.getElementById(id);
const money = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
});
const pesos = (value) => money.format(value);
let products = [],
  category = '',
  cart = {},
  quoted = '',
  pending = false,
  revision = 0;
const quantity = (sku) => cart[sku] || 0;
const bySku = (sku) => products.find((p) => p.sku === sku);
const entries = () => Object.entries(cart).map(([sku, quantity]) => ({ sku, quantity }));

async function api(path, body, key) {
  const res = await fetch(
    '/api/' + path,
    body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key } : {}) },
      body: JSON.stringify(body),
    },
  );
  const value = await res.json();
  if (!res.ok) throw Object.assign(new Error(value.message), { code: value.code });
  return value;
}
function stepper(p) {
  return (
    '<div class="stepper"><button data-sku="' +
    p.sku +
    '" data-delta="-1" aria-label="Quitar ' +
    p.name +
    '">−</button><b>' +
    quantity(p.sku) +
    '</b><button data-sku="' +
    p.sku +
    '" data-delta="1" aria-label="Sumar ' +
    p.name +
    '" ' +
    (quantity(p.sku) >= p.stock ? 'disabled' : '') +
    '>+</button></div>'
  );
}
function show() {
  const list = selectProducts(products, {
    category,
    query: $('query').value,
    available: $('available').checked,
    sort: $('sort').value,
  });
  $('grid').innerHTML = list
    .map(
      (p) =>
        '<article><div class="art">' +
        illustration(p.art) +
        '</div><div class="info"><small>' +
        p.unit +
        '</small><h3>' +
        p.name +
        '</h3><div class="buy"><strong>' +
        pesos(p.price) +
        '</strong>' +
        (quantity(p.sku)
          ? stepper(p)
          : '<button data-sku="' +
            p.sku +
            '" data-delta="1" aria-label="Agregar ' +
            p.name +
            ' ' +
            p.unit +
            '" ' +
            (!p.stock ? 'disabled' : '') +
            '>' +
            (p.stock ? '+ Agregar' : 'Sin stock') +
            '</button>') +
        '</div></div></article>',
    )
    .join('');
  $('status').textContent = list.length
    ? ''
    : 'No hay coincidencias. Probá otra búsqueda o cambiá los filtros.';
  $('count').textContent = Object.values(cart).reduce((a, b) => a + b, 0);
}
function order() {
  const delivery = $('delivery').value,
    coupon = $('coupon').value.trim().toUpperCase();
  return {
    items: entries(),
    delivery,
    ...(delivery === 'ship' ? { postalCode: $('postal').value } : {}),
    ...(coupon ? { coupon } : {}),
    payment: $('payment').value,
  };
}
function message(err) {
  return err.code ? err.message : 'No pudimos conectar con la tienda. Volvé a intentar.';
}
async function refreshQuote() {
  const version = ++revision,
    body = order();
  $('postal-field').hidden = body.delivery !== 'ship';
  $('postal').disabled = body.delivery !== 'ship';
  $('submit').disabled = true;
  quoted = '';
  $('error').textContent = '';
  $('summary').textContent = '';
  if (!body.items.length) return;
  const subtotal = body.items.reduce((sum, i) => sum + bySku(i.sku).price * i.quantity, 0);
  $('summary').textContent = 'Subtotal ' + pesos(subtotal);
  try {
    const result = await api('quote', body);
    if (version !== revision) return;
    quoted = JSON.stringify(body);
    $('summary').innerHTML = [
      ['Subtotal', result.subtotal],
      ['Descuento', -result.discount],
      ['Envío', result.shipping],
      ['Total', result.total],
    ]
      .map(
        ([label, value]) =>
          '<div><span>' + label + '</span><strong>' + pesos(value || 0) + '</strong></div>',
      )
      .join('');
    $('submit').disabled = false;
  } catch (err) {
    if (version === revision) $('error').textContent = message(err);
  }
}
function renderCart() {
  const items = entries();
  $('lines').innerHTML = items
    .map((i) => {
      const p = bySku(i.sku);
      return (
        '<div class="line"><div><strong>' +
        p.name +
        '</strong><br><small>' +
        p.unit +
        ' · ' +
        pesos(p.price * i.quantity) +
        '</small></div>' +
        stepper(p) +
        '</div>'
      );
    })
    .join('');
  $('checkout').hidden = !items.length;
  if (!items.length && !$('confirmation').textContent)
    $('confirmation').textContent = 'Tu pedido está vacío.';
  refreshQuote();
}
document.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-sku]');
  if (!button || pending) return;
  const { sku, delta } = button.dataset,
    next = quantity(sku) + Number(delta);
  if (next < 0 || next > bySku(sku).stock) return;
  if (next) cart[sku] = next;
  else delete cart[sku];
  $('confirmation').textContent = '';
  localStorage.setItem('serrano.cart', JSON.stringify(cart));
  show();
  if ($('cart').open) renderCart();
});
$('basket').onclick = () => {
  renderCart();
  $('cart').showModal();
};
$('close').onclick = () => $('cart').close();
$('fields').oninput = refreshQuote;
$('checkout').onsubmit = async (e) => {
  e.preventDefault();
  const body = order();
  if (pending || quoted !== JSON.stringify(body)) return;
  pending = true;
  $('fields').disabled = $('submit').disabled = true;
  $('error').textContent = '';
  const old = JSON.parse(localStorage.getItem('serrano.pending') || 'null');
  const key = old?.body === quoted ? old.key : crypto.randomUUID();
  localStorage.setItem('serrano.pending', JSON.stringify({ key, body: quoted }));
  try {
    const receipt = await api('orders', body, key);
    cart = {};
    localStorage.removeItem('serrano.cart');
    localStorage.removeItem('serrano.pending');
    $('confirmation').textContent =
      'Pedido de prueba #' + receipt.id.slice(0, 8) + ' confirmado por ' + pesos(receipt.total) + '.';
    $('checkout').reset();
    renderCart();
    show();
    await load();
  } catch (err) {
    $('error').textContent = message(err);
    if (err.code === 'OUT_OF_STOCK') {
      await load();
      renderCart();
      $('error').textContent = 'El stock cambió. Revisá las cantidades.';
    }
  } finally {
    pending = false;
    $('fields').disabled = false;
    $('submit').disabled = !quoted;
  }
};
async function load() {
  try {
    products = await api('products');
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem('serrano.cart'));
    } catch {
      saved = null;
    }
    cart = {};
    for (const p of products) {
      const n = saved?.[p.sku];
      if (Number.isSafeInteger(n) && n > 0 && p.stock > 0) cart[p.sku] = Math.min(n, p.stock);
    }
    $('categories').replaceChildren(
      ...['', ...new Set(products.map((p) => p.category))].map((value) => {
        const b = document.createElement('button');
        b.textContent = value || 'Todos';
        b.setAttribute('aria-pressed', value === category);
        b.onclick = () => {
          category = value;
          for (const item of $('categories').children) item.setAttribute('aria-pressed', b === item);
          show();
        };
        return b;
      }),
    );
    show();
  } catch (err) {
    $('status').textContent = message(err);
  }
}
for (const key of ['query', 'available', 'sort']) $(key).oninput = show;
load();
