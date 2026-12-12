function sameJsonValue(a, b) {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") {
    return false;
  }

  if (Array.isArray(a)) {
    return Array.isArray(b) &&
      a.length === b.length &&
      a.every((value, index) => sameJsonValue(value, b[index]));
  }
  if (Array.isArray(b)) return false;

  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every((key) => Object.hasOwn(b, key) && sameJsonValue(a[key], b[key]));
}

export function sameOrder(a, b) {
  if (a.items.length !== b.items.length) return false;

  for (const key of ["delivery", "expectedTotal", "payment", "postalCode", "coupon"]) {
    if (Object.hasOwn(a, key) !== Object.hasOwn(b, key) ||
        !sameJsonValue(a[key], b[key])) {
      return false;
    }
  }

  const quantities = new Map(a.items.map(({ sku, quantity }) => [sku, quantity]));
  return b.items.every(({ sku, quantity }) =>
    quantities.has(sku) && quantities.get(sku) === quantity
  );
}
