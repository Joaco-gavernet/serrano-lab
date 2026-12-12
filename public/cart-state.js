// One purchase state per browser. Keep the pending request and its key together,
// so a lost order response can be recovered even if the last pack sold out.
const purchaseKey = 'serrano.purchase';
const favoritesKey = 'serrano.favorites';
export function read(key, empty) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? empty;
  } catch {
    return empty;
  }
}
export function cleanCart(items, products) {
  const cart = {};
  for (const p of products) {
    const n = items?.[p.sku];
    if (Number.isSafeInteger(n) && n > 0 && p.stock > 0) cart[p.sku] = Math.min(n, p.stock);
  }
  return cart;
}
export function addItems(cart, items, products) {
  const next = { ...cart };
  for (const { sku, quantity } of items) {
    const product = products.find((p) => p.sku === sku);
    const n = (next[sku] || 0) + quantity;
    if (!product || !Number.isSafeInteger(n) || n < 0 || n > product.stock) return null;
    if (n) next[sku] = n;
    else delete next[sku];
  }
  return next;
}
function validItems(items, products) {
  return (
    Array.isArray(items) &&
    items.length > 0 &&
    items.length <= products.length &&
    new Set(items.map((i) => i?.sku)).size === items.length &&
    items.every(
      (i) => products.some((p) => p.sku === i?.sku) && Number.isSafeInteger(i.quantity) && i.quantity > 0,
    )
  );
}

const validId = (value) =>
  typeof value === 'string' &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value);
function validReceipt(last, products) {
  if (!validId(last?.id) || !validItems(last.items, products)) return false;
  if (!['pickup', 'ship'].includes(last.delivery)) return false;
  const amounts = [
    last.subtotal,
    last.discount,
    last.shipping,
    last.total,
    ...last.items.map((i) => i.unitPrice),
  ];
  if (!amounts.every((n) => Number.isSafeInteger(n) && n >= 0)) return false;
  return (
    last.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0) === last.subtotal &&
    last.discount <= last.subtotal &&
    last.subtotal - last.discount + last.shipping === last.total
  );
}

export function createBasket(onChange, onWarning) {
  let local = true;
  try {
    localStorage.getItem(purchaseKey);
  } catch {
    local = false;
  }
  let products = [];
  let purchase = { cart: {} };
  let favorites = new Set();
  function restore() {
    const state = local ? read(purchaseKey, {}) : purchase;
    const saved = local ? read(favoritesKey, []) : [...favorites];
    const known = new Set(products.map((p) => p.sku));
    favorites = new Set(Array.isArray(saved) ? saved.filter((s) => known.has(s)) : []);
    const { pending, last } = state;
    purchase = { cart: cleanCart(state.cart, products) };
    if (
      validId(pending?.key) &&
      validItems(pending.body?.items, products) &&
      ['pickup', 'ship'].includes(pending.body.delivery) &&
      Number.isSafeInteger(pending.body.expectedTotal) &&
      pending.body.expectedTotal >= 0
    ) {
      purchase.pending = pending;
    }
    if (validReceipt(last, products)) purchase.last = last;
  }
  function save(key = purchaseKey) {
    if (local) {
      try {
        localStorage.setItem(key, JSON.stringify(key === purchaseKey ? purchase : [...favorites]));
      } catch {
        local = false;
        onWarning('No pudimos guardar los cambios. Mantené esta pestaña abierta.');
      }
    }
    onChange();
  }
  function locked(work) {
    return navigator.locks.request(purchaseKey, async () => {
      restore();
      return work();
    });
  }
  window.addEventListener('storage', ({ key }) => {
    if (local && products.length && (!key || key === purchaseKey || key === favoritesKey)) {
      restore();
      onChange('external');
    }
  });
  return {
    get persistent() {
      return local;
    },
    get cart() {
      return purchase.cart;
    },
    get pending() {
      return purchase.pending;
    },
    get last() {
      return purchase.last;
    },
    get favorites() {
      return favorites;
    },
    setCatalog(catalog) {
      products = catalog;
      const raw = local ? read(purchaseKey, {}).cart : purchase.cart;
      restore();
      if (raw && !purchase.pending && Object.keys(raw).some((k) => raw[k] !== purchase.cart[k])) {
        save();
        return true;
      }
      return false;
    },
    toggle(sku) {
      return locked(() => {
        if (favorites.has(sku)) favorites.delete(sku);
        else favorites.add(sku);
        save(favoritesKey);
      });
    },
    change(items, expected) {
      return locked(() => {
        if (purchase.pending) {
          onWarning('Revisá la confirmación del pedido antes de hacer cambios.');
          return false;
        }
        if (expected && JSON.stringify(expected) !== JSON.stringify(lines(purchase.cart))) {
          onWarning('El pedido cambió. Revisá las cantidades antes de aplicar el cambio.');
          onChange();
          return false;
        }
        const next = addItems(purchase.cart, items, products);
        if (!next) {
          onWarning('La cantidad disponible cambió. Revisá tu pedido.');
          onChange();
          return false;
        }
        purchase.cart = next;
        save();
        return true;
      });
    },
    setQuantity(sku, expected, quantity) {
      return locked(() => {
        const product = products.find((p) => p.sku === sku);
        if (
          purchase.pending ||
          !Object.hasOwn(purchase.cart, sku) ||
          purchase.cart[sku] !== expected ||
          !product ||
          !Number.isSafeInteger(quantity) ||
          quantity <= 0 ||
          quantity > product.stock
        ) {
          onWarning(
            purchase.pending
              ? 'Revisá la confirmación del pedido antes de hacer cambios.'
              : 'La cantidad cambió o no está disponible. Revisá tu pedido.',
          );
          onChange();
          return false;
        }
        purchase.cart[sku] = quantity;
        save();
        return true;
      });
    },
    submit(body, send) {
      const prior = purchase.pending?.key;
      return locked(async () => {
        if (
          purchase.pending?.key !== prior ||
          (!prior && JSON.stringify(body.items) !== JSON.stringify(lines(purchase.cart)))
        ) {
          onChange('external');
          throw Object.assign(new Error('El pedido cambió en otra pestaña. Revisalo antes de confirmar.'), {
            code: 'STALE_ORDER',
          });
        }
        if (!prior) {
          purchase.pending = { body, key: crypto.randomUUID() };
          save();
        }
        const request = purchase.pending;
        try {
          const receipt = await send(request.body, request.key);
          purchase = { cart: {}, last: receipt };
          save();
          return receipt;
        } catch (error) {
          // A connection failure can happen after the order commits.
          if (typeof error.code === 'string' && error.code !== 'INTERNAL_ERROR') delete purchase.pending;
          save();
          throw error;
        }
      });
    },
  };
}
export function lines(cart) {
  return Object.keys(cart)
    .sort()
    .map((sku) => ({ sku, quantity: cart[sku] }));
}
