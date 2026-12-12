function equalJson(a, b) {
  if (a === b) return true;

  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") {
    return false;
  }

  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) &&
      a.length === b.length && a.every((value, index) => equalJson(value, b[index]));
  }

  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every(key => Object.hasOwn(b, key) && equalJson(a[key], b[key]));
}

export function sameOrder(a, b) {
  if (a.items.length !== b.items.length) return false;

  for (const key of ["delivery", "expectedTotal", "payment", "postalCode", "coupon"]) {
    if (Object.hasOwn(a, key) !== Object.hasOwn(b, key)) return false;
    if (Object.hasOwn(a, key) && !equalJson(a[key], b[key])) return false;
  }

  const quantities = new Map(b.items.map(({ sku, quantity }) => [sku, quantity]));
  return a.items.every(({ sku, quantity }) =>
    quantities.has(sku) && quantity === quantities.get(sku)
  );
}
