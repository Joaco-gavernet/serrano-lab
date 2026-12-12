function sameJson(a, b) {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (typeof a !== "object" || typeof b !== "object") return false;

  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) &&
      a.length === b.length &&
      a.every((value, index) => sameJson(value, b[index]));
  }

  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every(key => Object.hasOwn(b, key) && sameJson(a[key], b[key]));
}

export function sameOrder(a, b) {
  const { items: aItems, ...aDetails } = a;
  const { items: bItems, ...bDetails } = b;

  if (aItems.length !== bItems.length || !sameJson(aDetails, bDetails)) {
    return false;
  }

  const quantities = new Map(aItems.map(({ sku, quantity }) => [sku, quantity]));
  return bItems.every(({ sku, quantity }) =>
    quantities.has(sku) && quantities.get(sku) === quantity
  );
}
