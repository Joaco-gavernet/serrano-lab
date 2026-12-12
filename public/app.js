import { selectProducts, pricePerKg, searchRecovery } from './catalog.js';
import {
  $,
  api,
  icon,
  count,
  pack,
  label,
  photo,
  pesos,
  toast,
  openDialog,
  stepper,
  rememberFocus,
} from './ui.js';
import { createBasket, lines } from './cart-state.js';
import { createCheckout } from './checkout.js';
import { quickOrder } from './quick.js';

let products = [];
let category = '';
let filters = {};
let savedOnly = false;
let detailSku = null;
const product = (sku) => products.find((p) => p.sku === sku);
const basket = createBasket(change, toast);
const checkout = createCheckout(basket, () => products, load);
const openQuick = quickOrder(() => products, basket, checkout.open);
const query = $('query');
const grid = $('grid');
const sort = $('sort');
const form = $('filter-form');
const sizes = ['1 kg', '500 g', '50 g'];

const favorite = (p) =>
  `<button class="round favorite" data-favorite="${p.sku}" aria-pressed="${basket.favorites.has(p.sku)}" aria-label="Guardar ${label(p)} en favoritos">${icon('heart')}</button>`;
const quantity = (p) => basket.cart[p.sku] || 0;
const addButton = (p) =>
  quantity(p)
    ? stepper(p, quantity(p))
    : `<button class="add" data-sku="${p.sku}" data-delta="1" aria-label="${p.stock ? 'Agregar' : 'Sin stock'} ${label(p)}" ${p.stock ? '' : 'disabled'}>${p.stock ? icon('plus') + ' Agregar' : 'Sin stock'}</button>`;
const categories = () => ['', ...new Set(products.map((p) => p.category))];

function results({ available, size, min, max } = filters, text = query.value) {
  return selectProducts(products, { category, query: text, available, sort: sort.value }).filter(
    (p) =>
      (!savedOnly || basket.favorites.has(p.sku)) &&
      (!size || size === pack(p)) &&
      (min == null || p.price >= min) &&
      (max == null || p.price <= max),
  );
}
function urlFor(sku = null, selected = category) {
  const params = new URLSearchParams();
  if (query.value.trim()) params.set('q', query.value.trim());
  if (selected) params.set('categoria', selected);
  if (savedOnly) params.set('favoritos', '1');
  if (filters.available) params.set('stock', '1');
  if (filters.size) params.set('peso', filters.size);
  if (filters.min != null) params.set('desde', filters.min);
  if (filters.max != null) params.set('hasta', filters.max);
  if (sort.value !== 'default') params.set('orden', sort.value);
  if (sku) params.set('producto', sku);
  return '/' + (params.size ? '?' + params : '');
}
function readLocation() {
  const params = new URLSearchParams(location.search);
  query.value = (params.get('q') || '').slice(0, 80);
  category = categories().find((c) => c === params.get('categoria')) || '';
  savedOnly = params.get('favoritos') === '1';
  const order = params.get('orden');
  sort.value = [...sort.options].some((o) => o.value === order) ? order : 'default';
  filters = {};
  if (params.get('stock') === '1') filters.available = true;
  if (sizes.includes(params.get('peso'))) filters.size = params.get('peso');
  if (/^\d{1,7}$/.test(params.get('desde'))) filters.min = Number(params.get('desde'));
  if (/^\d{1,7}$/.test(params.get('hasta'))) filters.max = Number(params.get('hasta'));
  if (filters.min > filters.max) delete filters.max;
  show();
  if (location.hash.startsWith('#lista=')) {
    const hash = location.hash;
    history.replaceState({}, '', urlFor());
    if (basket.pending) {
      checkout.open();
      $('order-note').textContent = 'Recuperá el comprobante antes de volver a abrir la lista.';
    } else openQuick(hash);
    return;
  }
  const p = product(params.get('producto'));
  if (p) showDetail(p);
  else if ($('detail').open) $('detail').close();
}
function update(scroll = false, push = false) {
  history[push ? 'pushState' : 'replaceState']({}, '', urlFor());
  show();
  if (scroll) toCatalog();
}
function toCatalog() {
  $('tienda').scrollIntoView({ block: 'start' });
}
function reset() {
  filters = {};
  category = '';
  savedOnly = false;
  query.value = '';
  sort.value = 'default';
  update(true);
}
function productCard(p, i) {
  const price = pricePerKg(p);
  const unit = price !== p.price ? `${p.unit} · ${pesos(price)}/kg` : p.unit;
  const badge = !p.stock ? 'Sin stock' : p.stock <= 3 ? 'Quedan ' + p.stock : '';
  return `<article class="product${p.stock ? '' : ' sold'}" data-product="${p.sku}">
    <a href="${urlFor(p.sku)}" data-detail="${p.sku}" class="product-link">
      <div class="photo">${photo(p, i > 3)}${badge ? `<span class="stock-label">${badge}</span>` : ''}</div>
      <h3>${p.name}</h3><span class="unit">${unit}</span>
    </a>
    ${favorite(p)}
    <div class="buy"><strong>${pesos(p.price)}</strong>${addButton(p)}</div>
  </article>`;
}
function show() {
  if (!products.length) return;
  const list = results();
  $('status').className = 'sr-only';
  $('status').textContent = `${list.length} ${list.length === 1 ? 'producto' : 'productos'}`;
  $('title').textContent = savedOnly
    ? 'Mis favoritos'
    : query.value.trim()
      ? 'Resultados'
      : 'Nuestros productos';
  $('clear-search').hidden = !query.value;
  $('favorites').setAttribute('aria-pressed', String(savedOnly));
  sort.parentElement.classList.toggle('changed', sort.value !== 'default');
  for (const link of $('categories').children) {
    const value = link.dataset.category;
    link.href = urlFor(null, value);
    link.setAttribute('aria-current', String(value === category));
  }
  const applied = Object.keys(filters);
  $('filter-count').textContent = applied.length;
  $('filter-count').hidden = !applied.length;
  const tags = {
    available: 'Con stock',
    size: filters.size,
    min: 'Desde ' + pesos(filters.min),
    max: 'Hasta ' + pesos(filters.max),
    sort: sort.selectedOptions[0].text,
  };
  if (sort.value !== 'default' && matchMedia('(max-width: 640px)').matches) applied.push('sort');
  $('active-filters').innerHTML = applied
    .map(
      (key) =>
        `<button data-clear="${key}" aria-label="Quitar filtro ${tags[key]}">${tags[key]} ${icon('close')}</button>`,
    )
    .join('');
  const restore = rememberFocus(grid);
  grid.innerHTML = list.map(productCard).join('');
  restore();
  $('empty').hidden = !!list.length;
  $('search-choices').replaceChildren();
  if (!list.length) showEmpty();
}

function acceptSearch(value) {
  query.value = value;
  update(true, true);
  grid.querySelector('[data-detail]')?.focus({ preventScroll: true });
}

function showEmpty() {
  const noSaved = savedOnly && !basket.favorites.size;
  $('empty-title').textContent = noSaved ? 'Todavía no guardaste productos' : 'No encontramos productos';
  $('empty-body').textContent = noSaved
    ? 'Usá el corazón para guardar lo que comprás seguido en este navegador.'
    : query.value.trim()
      ? `Probá con otro nombre o quitá los filtros de “${query.value.trim()}”.`
      : 'Probá con otra categoría o quitá algún filtro.';
  const action = $('suggest-query');
  action.hidden = true;
  if (!query.value.trim() || noSaved) return;
  const { correction, choices } = searchRecovery(products, query.value);
  if (choices.length) {
    const visible = results(filters, '').filter((p) => choices.includes(p));
    if (!visible.length) return;
    $('empty-title').textContent = '¿Qué producto buscabas?';
    $('empty-body').textContent = 'Sin coincidencias exactas para “' + query.value.trim() + '”.';
    $('status').textContent =
      visible.length === 1
        ? 'Hay una opción similar en tu selección.'
        : 'Hay ' + visible.length + ' opciones similares en tu selección.';
    for (const p of visible) {
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.innerHTML = `${photo(p)}<span><b>${p.name}</b>${pack(p)} · ${p.stock ? pesos(p.price) : 'Sin stock'}</span>${icon('arrow')}`;
      choice.onclick = () => acceptSearch(p.name + ' ' + pack(p));
      $('search-choices').append(choice);
    }
    return;
  }
  const inCatalog = selectProducts(products, { query: query.value }).length;
  if (correction && results(filters, correction).length) {
    $('empty-body').textContent = 'No hay resultados para “' + query.value.trim() + '”.';
    action.textContent = '¿Buscabas ' + correction + '?';
  } else if (inCatalog) {
    $('empty-body').textContent =
      inCatalog === 1
        ? 'Hay un producto que coincide fuera de esta selección.'
        : 'Hay ' + inCatalog + ' productos que coinciden fuera de esta selección.';
    action.textContent = 'Ver ' + (inCatalog === 1 ? 'resultado' : 'resultados') + ' sin filtros';
  } else return;
  action.hidden = false;
  action.onclick = () => {
    if (!correction) {
      filters = {};
      category = '';
      savedOnly = false;
    }
    acceptSearch(correction ?? query.value);
  };
}
function refreshBasket() {
  const n = count(basket.cart);
  $('count').textContent = n;
  $('quantity-label').textContent = n === 1 ? 'unidad' : 'unidades';
  $('favorite-count').hidden = !basket.favorites.size;
  $('favorite-count').textContent = basket.favorites.size;
  const floating = $('floating-cart');
  floating.hidden = !n && !basket.pending;
  floating.querySelector('span').textContent = basket.pending ? 'Revisar pedido' : `Ver pedido (${n})`;
  floating.querySelector('b').textContent = pesos(
    basket.pending?.body.expectedTotal ??
      lines(basket.cart).reduce((sum, i) => sum + i.quantity * product(i.sku).price, 0),
  );
}
function change(source) {
  refreshBasket();
  if (savedOnly) show();
  else {
    // A quantity change must not replace the surrounding image or product link.
    const restore = rememberFocus(grid);
    for (const card of grid.children) {
      const p = product(card.dataset.product);
      const fav = card.querySelector('[data-favorite]');
      fav.setAttribute('aria-pressed', String(basket.favorites.has(p.sku)));
      const buy = card.querySelector('.buy');
      const current = Number(buy.querySelector('.stepper b')?.textContent) || 0;
      if (current !== quantity(p)) {
        buy.lastElementChild.outerHTML = addButton(p);
      }
    }
    restore();
  }
  if ($('cart').open) {
    if (source === 'external') $('order-note').textContent = 'El pedido se actualizó en otra pestaña.';
    checkout.render();
  }
  if ($('detail').open && detailSku) showDetail(product(detailSku), Number($('amount')?.value) || 1);
}
function packSaving(options) {
  if (options.length !== 2) return '';
  const half = options.find((o) => pack(o) === '500 g');
  const kilo = options.find((o) => pack(o) === '1 kg');
  if (!half || !kilo || half.stock < 2 || !kilo.stock) return '';
  const difference = 2 * half.price - kilo.price;
  return difference > 0
    ? '<p id="pack-saving">Con 1 kg ahorrás <b>' + pesos(difference) + '</b> frente a 2 de 500 g.</p>'
    : '';
}
function showDetail(p, n = 1) {
  const remaining = p.stock - quantity(p);
  const options = products.filter((other) => other.name === p.name);
  const amounts = options
    .map(
      (o) =>
        `<a data-detail="${o.sku}" href="${urlFor(o.sku)}" aria-current="${o.sku === p.sku}">${pack(o)}</a>`,
    )
    .join('');
  detailSku = p.sku;
  const restore = rememberFocus($('profile'));
  $('profile').innerHTML = `
    <div class="detail-photo">${photo(p)}${favorite(p)}</div>
    <div class="detail-copy">
      <span class="kicker">${p.category}</span>
      <h2 id="detail-title">${p.name}</h2>
      <p>${p.description}</p>
      <div class="price">${pesos(p.price)} <span class="unit">${pack(p)} · ${pesos(pricePerKg(p))}/kg</span></div>
      <span class="code">Código ${p.sku} · ${p.stock ? p.stock + ' disponibles' : 'Sin stock'}</span>
      ${options.length > 1 ? `<div class="sizes" aria-label="Presentación">${amounts}</div>` : ''}
      ${packSaving(options)}
      ${
        remaining > 0
          ? `<form class="detail-bottom" id="detail-add">
        <div class="stepper amount"><button type="button" id="less" aria-label="Disminuir cantidad">${icon('minus')}</button>
          <input type="number" id="amount" name="quantity" aria-label="Cantidad" required min="1" step="1" max="${remaining}" inputmode="numeric" value="${Math.min(n, remaining)}">
          <button type="button" id="more" aria-label="Aumentar cantidad">${icon('plus')}</button></div>
        <button type="submit" class="primary" id="detail-buy">Agregar</button>
      </form>`
          : quantity(p)
            ? '<button class="primary full" data-open="cart">Ver unidades en mi pedido</button>'
            : '<button class="outline full" id="alternatives">Ver productos similares</button>'
      }
      <small>${quantity(p) ? quantity(p) + ' en tu pedido · ' : ''}Imagen ilustrativa · Precio de prueba</small>
      <a href="${p.source}" class="source-link" target="_blank" rel="noreferrer">Ver publicación de Serrano ${icon('external')}</a>
    </div>`;
  if (remaining > 0) {
    const amount = $('amount');
    function recalculate() {
      const units = amount.valueAsNumber;
      $('less').disabled = units <= 1;
      $('more').disabled = units >= remaining;
      $('detail-buy').textContent = amount.validity.valid ? 'Agregar · ' + pesos(units * p.price) : 'Agregar';
    }
    $('less').onclick = () => {
      amount.stepDown();
      recalculate();
    };
    $('more').onclick = () => {
      amount.stepUp();
      recalculate();
    };
    amount.oninput = recalculate;
    recalculate();
    $('detail-add').onsubmit = async (e) => {
      e.preventDefault();
      const units = amount.valueAsNumber;
      $('detail-buy').disabled = true;
      if (await basket.change([{ sku: p.sku, quantity: units }])) {
        $('detail').close();
        toast('Agregaste ' + units + ' × ' + p.name, 'Ver pedido', checkout.open);
      } else if ($('detail-buy')) $('detail-buy').disabled = false;
    };
  } else if (!quantity(p)) {
    $('alternatives').onclick = () => {
      category = p.category;
      query.value = '';
      savedOnly = false;
      filters = { available: true };
      $('detail').close();
      update(true);
    };
  }
  openDialog('detail');
  restore();
  document.title = p.name + ' · ' + pack(p) + ' | Serrano Mayorista';
}
$('detail').onclose = () => {
  if ($('detail').open) return;
  const focusSku = detailSku;
  detailSku = null;
  document.title = 'Serrano Mayorista · Frutos secos, mixes y granolas';
  if (new URLSearchParams(location.search).has('producto')) {
    if (history.state?.detail) history.back();
    else history.replaceState({}, '', urlFor());
  }
  if (!document.querySelector('dialog[open]'))
    grid.querySelector(`[data-detail="${focusSku}"]`)?.focus({ preventScroll: true });
};
function formFilters() {
  const { available, size, min, max } = form.elements;
  const next = {};
  if (available.checked) next.available = true;
  if (size.value) next.size = size.value;
  for (const field of [min, max]) {
    const value = field.value
      .trim()
      .replace(/^\$\s*/, '')
      .replace(/\.(?=\d{3}$)/, '');
    if (!value) continue;
    if (!/^\d{1,7}$/.test(value)) return { error: 'Ingresá precios en pesos sin decimales.', field };
    next[field.name] = Number(value);
  }
  if (next.max < next.min) return { error: 'El precio máximo debe ser mayor o igual al mínimo.', field: max };
  return { next };
}
function previewFilters() {
  const { next, error } = formFilters();
  const total = next ? results(next).length : 0;
  $('filter-error').textContent = error || '';
  $('apply-filters').textContent = error
    ? 'Aplicar filtros'
    : `Ver ${total} ${total === 1 ? 'producto' : 'productos'}`;
}
function showFilters() {
  form.elements.available.checked = !!filters.available;
  form.elements.size.value = filters.size ?? '';
  form.elements.min.value = filters.min ?? '';
  form.elements.max.value = filters.max ?? '';
  previewFilters();
  openDialog('filters');
}
form.onreset = () => queueMicrotask(previewFilters);
form.oninput = previewFilters;
form.onsubmit = (e) => {
  e.preventDefault();
  const { next, field } = formFilters();
  if (!next) {
    previewFilters();
    field.focus();
    return;
  }
  filters = next;
  $('filters').close();
  update(true, true);
};
document.addEventListener('click', async (e) => {
  const el = e.target.closest('button,a');
  if (!el || el.disabled || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const data = el.dataset;
  if (data.catalog !== undefined) {
    e.preventDefault();
    document.querySelector('dialog[open]')?.close();
    reset();
    $('tienda').focus({ preventScroll: true });
  }
  if (data.help) {
    for (const item of $('help').querySelectorAll('details')) item.open = item.dataset.topic === data.help;
    openDialog('help');
  }
  if (data.open) {
    if (data.open === 'filters') showFilters();
    else if (data.open === 'cart') checkout.open();
    else if (data.open === 'quick') openQuick();
    else openDialog(data.open);
  }
  if (data.category !== undefined) {
    e.preventDefault();
    category = data.category;
    update(false, true);
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  if (data.clear) {
    if (data.clear === 'sort') sort.value = 'default';
    else delete filters[data.clear];
    update();
    $('filter').focus({ preventScroll: true });
  }
  if (data.detail) {
    e.preventDefault();
    const replace = $('detail').open;
    history[replace ? 'replaceState' : 'pushState'](
      { detail: replace ? history.state?.detail : true },
      '',
      urlFor(data.detail),
    );
    showDetail(product(data.detail));
  }
  if (data.favorite) {
    await basket.toggle(data.favorite);
    if ($('detail').open || savedOnly) return;
    toast(basket.favorites.has(data.favorite) ? 'Guardado en favoritos' : 'Quitado de favoritos');
  }
  if (data.sku && !checkout.busy) {
    if (basket.pending) {
      checkout.open();
      return;
    }
    const delta = Number(data.delta);
    const p = product(data.sku);
    if (await basket.change([{ sku: p.sku, quantity: delta }])) {
      if (delta === -1 && !quantity(p))
        toast('Eliminaste ' + p.name, 'Deshacer', () => basket.change([{ sku: p.sku, quantity: 1 }]));
      else if (!$('cart').open && quantity(p) === 1 && delta > 0 && !matchMedia('(max-width:740px)').matches)
        toast('Agregaste ' + p.name, 'Ver pedido', checkout.open);
    }
  }
});

query.oninput = () => update(true);
$('search').onsubmit = (e) => {
  e.preventDefault();
  query.blur();
  update(true);
};
$('clear-search').onclick = () => {
  query.value = '';
  update();
  query.focus();
};
sort.onchange = () => update(false, true);
$('favorites').onclick = () => {
  savedOnly = !savedOnly;
  filters = {};
  category = '';
  query.value = '';
  update(true, true);
};
$('reset').onclick = reset;
window.addEventListener('popstate', () => {
  if (products.length) readLocation();
});

async function load() {
  try {
    const first = !products.length;
    products = await api('products');
    const adjusted = basket.setCatalog(products);
    $('categories').innerHTML = categories()
      .map((value) => `<a class="pill" data-category="${value}">${value || 'Todos'}</a>`)
      .join('');
    if (first) {
      readLocation();
      if (location.hash === '#tienda' || (location.search && !detailSku)) toCatalog();
      if (basket.pending) checkout.open();
      else if (adjusted) toast('El stock cambió. Ajustamos tu pedido.', 'Revisar', checkout.open);
    } else show();
    refreshBasket();
    return adjusted;
  } catch (err) {
    if (products.length) {
      toast('No pudimos actualizar el stock.', 'Reintentar', load);
      return false;
    }
    $('status').innerHTML =
      'No pudimos cargar la tienda. <button class="text" id="retry-load">Volver a intentar</button>';
    $('retry-load').onclick = load;
    return false;
  }
}
load();
