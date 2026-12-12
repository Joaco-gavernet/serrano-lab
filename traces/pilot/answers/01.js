function sameValue(a, b) {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") {
    return false;
  }

  if (Array.isArray(a)) {
    return Array.isArray(b) &&
      a.length === b.length &&
      a.every((value, index) => sameValue(value, b[index]));
  }
  if (Array.isArray(b)) return false;

  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && sameValue(a[key], b[key]));
}

export function sameOrder(a, b) {
  const fields = ["delivery", "expectedTotal", "payment", "postalCode", "coupon"];
  for (const field of fields) {
    const present = Object.hasOwn(a, field);
    if (present !== Object.hasOwn(b, field)) return false;
    if (present && !sameValue(a[field], b[field])) return false;
  }

  if (a.items.length !== b.items.length) return false;

  const quantities = new Map(a.items.map(({ sku, quantity }) => [sku, quantity]));
  return b.items.every(({ sku, quantity }) =>
    quantities.has(sku) && quantities.get(sku) === quantity
  );
}
