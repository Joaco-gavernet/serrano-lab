export const MINIMUM_SUBTOTAL = 10000;
export const FREE_SHIPPING_SUBTOTAL = 50000;
export const SHIPPING_COST = 3500;
export const discountFor = (subtotal, coupon) => (coupon === 'MAYOR10' ? Math.floor(subtotal / 10) : 0);

function cartSubtotal(catalog, cart) {
  let subtotal = 0;
  for (const [sku, quantity] of Object.entries(cart)) {
    const product = catalog.get(sku);
    if (!product || !Number.isSafeInteger(quantity) || quantity <= 0 || quantity > product.stock) return null;
    subtotal += product.price * quantity;
  }
  return Number.isSafeInteger(subtotal) ? subtotal : null;
}

export function suggestPack(products, cart, delivery, coupon) {
  if (Object.keys(cart).length === 0) return null;
  const catalog = new Map(products.map((product) => [product.sku, product]));
  const subtotal = cartSubtotal(catalog, cart);
  if (subtotal === null) return null;

  const belowMinimum = subtotal < MINIMUM_SUBTOTAL;
  const discountedSubtotal = subtotal - discountFor(subtotal, coupon);
  if (!belowMinimum && (delivery !== 'ship' || discountedSubtotal >= FREE_SHIPPING_SUBTOTAL)) return null;

  let suggestion = null;
  let bestPrice = Infinity;
  let bestInCart = false;
  for (const { sku, price, stock } of products) {
    const quantity = Object.hasOwn(cart, sku) ? cart[sku] : 0;
    if (quantity >= stock || price > bestPrice) continue;
    const inCart = quantity > 0;
    if (price === bestPrice && (bestInCart || !inCart)) continue;

    const nextSubtotal = subtotal + price;
    let saving = 0;
    if (belowMinimum) {
      if (nextSubtotal < MINIMUM_SUBTOTAL) continue;
    } else {
      const nextDiscountedSubtotal = nextSubtotal - discountFor(nextSubtotal, coupon);
      if (nextDiscountedSubtotal < FREE_SHIPPING_SUBTOTAL) continue;
      saving = discountedSubtotal + SHIPPING_COST - nextDiscountedSubtotal;
      if (saving <= 0) continue;
    }
    suggestion = { sku, saving };
    bestPrice = price;
    bestInCart = inCart;
  }

  return suggestion;
}

export function goldenSwap(products, cart, delivery, coupon) {
  const catalog = new Map(products.map((product) => [product.sku, product]));
  const half = catalog.get('G05');
  const whole = catalog.get('G10');
  if (!half || !whole || !cart.G05) return null;

  const maxPairs = Math.min(Math.floor(cart.G05 / 2), whole.stock - (cart.G10 ?? 0));
  if (maxPairs <= 0) return null;

  const subtotal = cartSubtotal(catalog, cart);
  if (subtotal === null || subtotal < MINIMUM_SUBTOTAL) return null;

  const finalTotal = (amount) => {
    const discounted = amount - discountFor(amount, coupon);
    return discounted + (delivery === 'ship' && discounted < FREE_SHIPPING_SUBTOTAL ? SHIPPING_COST : 0);
  };
  const originalTotal = finalTotal(subtotal);
  const changePerPair = whole.price - half.price * 2;
  let best = null;
  for (let pairs = 1; pairs <= maxPairs; pairs += 1) {
    const nextSubtotal = subtotal + pairs * changePerPair;
    if (nextSubtotal < MINIMUM_SUBTOTAL || !Number.isSafeInteger(nextSubtotal)) continue;

    const saving = originalTotal - finalTotal(nextSubtotal);
    if (saving > (best?.saving ?? 0)) best = { pairs, saving };
  }
  return best;
}
