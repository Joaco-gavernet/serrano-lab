import {
  $,
  downloadCsv,
  api,
  icon,
  label,
  pack,
  pesos,
  photo,
  rememberFocus,
  stepper,
  toast,
  openDialog,
} from './ui.js';
import { row, summary, showReceipt } from './receipt.js';
import { lines } from './cart-state.js';
import {
  MINIMUM_SUBTOTAL,
  SHIPPING_COST,
  FREE_SHIPPING_SUBTOTAL,
  suggestPack,
  discountFor,
} from './terms.js';

const form = $('checkout');
const cart = $('cart');
const submit = $('submit');
const connection = 'Se perdió la conexión. Volvé a intentar.';

export function createCheckout(basket, catalog, load) {
  const product = (sku) => catalog().find((item) => item.sku === sku);
  let revision = 0;
  let quoted;
  let busy = false;
  let coupon = '';
  let confirmed = false;
  const delivery = () => form.elements.delivery.value;
  const body = () => ({
    items: lines(basket.cart),
    delivery: delivery(),
    ...(delivery() === 'ship' ? { postalCode: $('postal').value.trim() } : {}),
    ...(coupon ? { coupon } : {}),
    payment: $('payment').value,
  });
  const totalOf = (items) => items.reduce((sum, i) => sum + product(i.sku).price * i.quantity, 0);
  const enable = (text, disabled = false) => {
    submit.textContent = text;
    submit.disabled = disabled || busy;
    submit.setAttribute('aria-busy', String(busy));
  };
  const hideForm = (hidden) => {
    form.hidden = hidden;
    $('lines').hidden = hidden;
    $('progress').hidden = hidden;
    if (hidden) $('suggest-pack').hidden = true;
    submit.hidden = hidden;
    submit.nextElementSibling.hidden = hidden;
  };
  function progress(subtotal, discount) {
    const under = subtotal < MINIMUM_SUBTOTAL;
    const target = under ? MINIMUM_SUBTOTAL : FREE_SHIPPING_SUBTOTAL;
    const paid = under ? subtotal : subtotal - discount;
    const missing = target - paid;
    const text = under
      ? `Te faltan <b>${pesos(missing)}</b> para la compra mínima`
      : missing > 0
        ? `Te faltan <b>${pesos(missing)}</b> para el envío gratis`
        : '<b>¡Tenés envío gratis!</b>';
    $('progress').innerHTML =
      `<div>${icon(under ? 'bag' : missing > 0 ? 'truck' : 'check')}<span>${text}</span></div>
      <progress aria-label="${under ? 'Compra mínima' : 'Envío gratis'}" value="${Math.min(paid, target)}" max="${target}"></progress>`;
    $('delivery-fee').textContent =
      subtotal - discount >= FREE_SHIPPING_SUBTOTAL ? 'Gratis' : pesos(SHIPPING_COST);
  }
  function offerPack() {
    const suggestion = suggestPack(catalog(), basket.cart, delivery(), coupon);
    const box = $('suggest-pack');
    box.hidden = !suggestion;
    if (!suggestion) return;
    const p = product(suggestion.sku);
    const benefit = suggestion.saving
      ? 'Ahorrá ' + pesos(suggestion.saving) + ' en total con envío gratis'
      : 'Llegá al mínimo con una unidad más';
    box.innerHTML =
      photo(p) +
      '<div><strong>' +
      benefit +
      '</strong><span>' +
      label(p) +
      ' · ' +
      pesos(p.price) +
      '</span></div>' +
      '<button class="outline" type="button" aria-label="Agregar ' +
      label(p) +
      '">Agregar</button>';
    box.querySelector('button').onclick = async (e) => {
      if (busy) return;
      e.currentTarget.disabled = true;
      if (await basket.change([{ sku: p.sku, quantity: 1 }])) {
        $('lines')
          .querySelector('[data-sku="' + p.sku + '"][data-delta="-1"]')
          ?.focus();
      }
    };
  }
  function errorText(message, retry = false) {
    $('error').textContent = message;
    if (retry) {
      const button = document.createElement('button');
      button.className = 'text';
      button.textContent = 'Reintentar';
      button.onclick = () => refreshQuote();
      $('error').append(' ', button);
    }
  }
  function validatePostal() {
    const invalid = delivery() === 'ship' && !/^\d{4}$/.test($('postal').value.trim());
    $('postal-error').textContent = invalid ? 'Ingresá un código postal de 4 dígitos.' : '';
    $('postal').setAttribute('aria-invalid', String(invalid));
    return !invalid;
  }
  async function refreshQuote() {
    const current = ++revision;
    quoted = null;
    if (busy || !cart.open || basket.pending) return;
    const order = body();
    const ship = order.delivery === 'ship';
    $('postal-field').hidden = !ship;
    $('postal').disabled = !ship;
    $('postal-error').textContent = '';
    $('postal').removeAttribute('aria-invalid');
    errorText('');
    if (!order.items.length) return;
    const subtotal = totalOf(order.items);
    const discount = discountFor(subtotal, coupon);
    progress(subtotal, discount);
    offerPack();
    $('summary').innerHTML =
      row('Subtotal', pesos(subtotal)) + (discount ? row('Descuento del 10%', '−' + pesos(discount)) : '');
    if (subtotal < MINIMUM_SUBTOTAL) {
      enable('Seguir comprando');
      return;
    }
    if (ship && !/^\d{4}$/.test(order.postalCode)) {
      if (order.postalCode.length >= 4) validatePostal();
      enable('Ingresar código postal');
      return;
    }
    enable('Calculando total…', true);
    try {
      const result = await api('quote', order);
      if (current !== revision) return;
      if (result.items.some((item) => item.unitPrice !== product(item.sku).price)) {
        await load();
        if (current !== revision) return;
        if (result.items.some((item) => item.unitPrice !== product(item.sku).price)) {
          errorText('No pudimos verificar los precios. Volvé a calcular el pedido.', true);
          enable('Confirmar pedido', true);
          return;
        }
        $('order-note').textContent = 'Actualizamos los precios. Revisá el total antes de confirmar.';
        render();
        return;
      }
      $('summary').innerHTML = summary(result, order.delivery);
      quoted = { body: JSON.stringify(order), total: result.total };
      enable('Confirmar pedido · ' + pesos(result.total));
    } catch (err) {
      if (current !== revision) return;
      if (err.code === 'OUT_OF_STOCK') {
        const changed = await load();
        if (changed) {
          $('order-note').textContent = 'El stock cambió. Ajustamos las cantidades de tu pedido.';
          return;
        }
      }
      errorText(typeof err.code === 'string' ? err.message : connection, true);
      enable('Confirmar pedido', true);
    }
  }
  function setCoupon(value) {
    coupon = value;
    $('coupon').value = value;
    $('coupon').readOnly = Boolean(value);
    $('coupon-error').textContent = '';
    $('coupon').removeAttribute('aria-invalid');
    $('apply-coupon').textContent = value ? 'Quitar' : 'Aplicar';
    $('offer-label').textContent = value ? 'MAYOR10 · 10% de descuento' : 'Tengo un cupón';
    if (value) $('offer').open = false;
    refreshQuote();
  }
  function applyCoupon() {
    if (coupon) {
      setCoupon('');
      $('coupon').focus();
      return;
    }
    const value = $('coupon').value.toUpperCase().trim();
    if (value !== 'MAYOR10') {
      $('coupon-error').textContent = 'Cupón inválido. Probá con MAYOR10.';
      $('coupon').setAttribute('aria-invalid', 'true');
      $('coupon').focus();
      return;
    }
    setCoupon(value);
  }

  $('save-list').onclick = () => {
    const items = Object.keys(basket.cart).length ? lines(basket.cart) : basket.last.items;
    downloadCsv(
      'serrano-pedido.csv',
      items.map((i) => i.sku + ';' + i.quantity),
    );
  };
  function render() {
    if (!cart.open || busy) return;
    const restore = rememberFocus($('lines'));
    const items = lines(basket.cart);
    const empty = !items.length;
    $('session-warning').hidden = basket.persistent;
    $('save-list').hidden = !!basket.pending || (empty && !basket.last);
    $('confirmation').replaceChildren();
    $('cart-empty').hidden = true;
    $('fields').disabled = false;
    $('lines').inert = false;
    $('suggest-pack').inert = false;
    ++revision;
    errorText('');
    if (basket.pending) {
      hideForm(true);
      submit.hidden = submit.nextElementSibling.hidden = false;
      $('confirmation').innerHTML =
        `<div class="receipt">${icon('refresh')}<h3>Falta confirmar el resultado</h3><p>Se interrumpió la conexión. Reintentá con el mismo pedido de ${pesos(basket.pending.body.expectedTotal)} para recuperar el comprobante sin duplicarlo.</p></div>`;
      enable('Recuperar comprobante');
      return;
    }
    hideForm(empty);
    if (empty) {
      if (basket.last) {
        showReceipt(basket.last, confirmed, product, async (available) => {
          if (!(await basket.change(available))) errorText('El stock cambió. Revisá el pedido en la tienda.');
        });
      } else $('cart-empty').hidden = false;
      return;
    }
    confirmed = false;
    $('lines').innerHTML = items
      .map(({ sku, quantity }) => {
        const p = product(sku);
        return `<div class="line">
        ${photo(p)}
        <div><b>${p.name}</b><p class="unit">${pack(p)} · ${pesos(p.price)} c/u</p>${stepper(p, quantity, true)}</div>
        <div><button data-remove="${sku}" class="round" aria-label="Eliminar ${label(p)}">${icon('trash')}</button>
        <strong>${pesos(p.price * quantity)}</strong></div>
      </div>`;
      })
      .join('');
    refreshQuote();
    restore();
  }
  function open() {
    openDialog('cart');
    render();
  }
  function editQuantity(sku) {
    const p = product(sku);
    const expected = basket.cart[sku];
    const input = $('units');
    const editor = $('quantity');
    const save = $('quantity-save');
    $('quantity-product').innerHTML =
      photo(p) + '<div><b>' + p.name + '</b><span>' + pack(p) + ' · ' + pesos(p.price) + ' c/u</span></div>';
    $('quantity-limit').textContent = 'Hasta ' + p.stock + ' unidades disponibles.';
    input.value = String(expected);
    function validate() {
      const n = Number(input.value);
      const valid = /^[1-9]\d*$/.test(input.value) && n <= p.stock;
      input.setAttribute('aria-invalid', String(!valid));
      $('quantity-error').textContent = valid ? '' : 'Usá un número entero entre 1 y ' + p.stock + '.';
      save.disabled = !valid;
      save.textContent = valid ? 'Actualizar · ' + pesos(n * p.price) : 'Actualizar';
      return valid;
    }
    input.oninput = validate;
    $('quantity-form').onsubmit = async (event) => {
      event.preventDefault();
      if (!validate()) return;
      const quantity = Number(input.value);
      editor.close();
      await basket.setQuantity(sku, expected, quantity);
      const trigger = $('lines').querySelector('[data-quantity="' + sku + '"]');
      (trigger ?? $('cart-title')).focus({ preventScroll: true });
    };
    validate();
    editor.showModal();
    input.select();
  }
  $('lines').onclick = async (e) => {
    const edit = e.target.closest('[data-quantity]');
    if (edit && !busy) return editQuantity(edit.dataset.quantity);

    const sku = e.target.closest('[data-remove]')?.dataset.remove;
    if (!sku || busy) return;
    const n = basket.cart[sku];
    if (await basket.change([{ sku, quantity: -n }]))
      toast('Eliminaste ' + product(sku).name, 'Deshacer', () => basket.change([{ sku, quantity: n }]));
  };
  $('postal').onblur = validatePostal;
  $('postal').oninput = refreshQuote;
  $('delivery').onchange = () => {
    refreshQuote();
    if (delivery() === 'ship') $('postal').focus();
  };
  $('payment').onchange = refreshQuote;
  $('apply-coupon').onclick = applyCoupon;
  $('coupon').onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyCoupon();
    }
  };
  $('coupon').oninput = () => {
    $('coupon-error').textContent = '';
    $('coupon').removeAttribute('aria-invalid');
  };
  cart.addEventListener('cancel', (e) => {
    if (busy) e.preventDefault();
  });
  cart.addEventListener('close', () => {
    ++revision;
    $('order-note').textContent = '';
    confirmed = false;
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const order = body();
    if (!basket.pending) {
      if (!order.items.length) return;
      if (totalOf(order.items) < MINIMUM_SUBTOTAL) {
        cart.close();
        $('tienda').scrollIntoView();
        $('tienda').focus({ preventScroll: true });
        return;
      }
      if (!validatePostal()) {
        $('postal').focus();
        return;
      }
      if (!coupon && $('coupon').value.trim()) {
        $('offer').open = true;
        applyCoupon();
        return;
      }
      if (quoted?.body !== JSON.stringify(order)) {
        await refreshQuote();
        return;
      }
    }
    const previousReceipt = basket.last?.id;
    busy = true;
    ++revision;
    $('lines').inert = true;
    $('suggest-pack').inert = true;
    $('fields').disabled = true;
    $('close').disabled = true;
    $('save-list').disabled = true;
    cart.setAttribute('closedby', 'none');
    errorText('');
    enable('Confirmando…');
    try {
      await basket.submit({ ...order, expectedTotal: quoted?.total }, (data, key) =>
        api('orders', data, key),
      );
      confirmed = true;
      form.reset();
      $('offer').open = false;
      $('order-note').textContent = '';
      setCoupon('');
      await load();
      finish();
      if (!cart.open) open();
      $('cart-title').focus();
      cart.querySelector('.scroll-area').scrollTop = 0;
    } catch (err) {
      if (err.code === 'OUT_OF_STOCK' || err.code === 'PRICE_CHANGED') await load();
      finish();
      if (
        err.code === 'STALE_ORDER' &&
        basket.last &&
        basket.last.id !== previousReceipt &&
        !Object.keys(basket.cart).length
      ) {
        $('order-note').textContent = 'El pedido se confirmó en otra pestaña. Este es el último comprobante.';
      } else if (!basket.pending) errorText(typeof err.code === 'string' ? err.message : connection);
    }
    function finish() {
      busy = false;
      $('close').disabled = false;
      $('save-list').disabled = false;
      cart.removeAttribute('closedby');
      render();
    }
  };
  return {
    open,
    render,
    get busy() {
      return busy;
    },
  };
}
