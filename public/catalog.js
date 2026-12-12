function normalizeSearch(text) {
  return text.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
}

const packageSize = /\b(\d+)\s*(kg|g)\b/;

function searchWords(text) {
  return (
    text
      .replace(/\p{Pd}/gu, ' ')
      .replace(/\bnueces\b/g, 'nuez')
      .replace(/\b(almendra|pistacho|granola|barra)s\b/g, '$1')
      .replace(/\bcastanas?\b/g, 'castana')
      .replace(/\bcashews?\b/g, 'caju')
      .replace(/\b(\d+)\s*(kg|g)\b/g, '$1$2')
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

export function pricePerKg(product) {
  const size = product.unit?.match(packageSize);
  if (!size || Number(size[1]) === 0) return null;

  const kilograms = Number(size[1]) / (size[2] === 'g' ? 1000 : 1);
  return product.price / kilograms;
}

function isOneEdit(left, right) {
  if (left === right || Math.abs(left.length - right.length) > 1) return false;
  if (left.length > right.length) return isOneEdit(right, left);

  let first = 0;
  while (first < left.length && left[first] === right[first]) first += 1;

  if (left.length < right.length) return left.slice(first) === right.slice(first + 1);
  if (left.slice(first + 1) === right.slice(first + 1)) return true;
  return (
    left[first] === right[first + 1] &&
    left[first + 1] === right[first] &&
    left.slice(first + 2) === right.slice(first + 2)
  );
}

export function suggestSearch(products, query) {
  const words = searchWords(normalizeSearch(query));
  if (!words.some((word) => word.length >= 4) || words.some((word) => /\p{N}/u.test(word))) {
    return null;
  }
  if (selectProducts(products, { query }).length) return null;

  let suggestion = null;
  for (const { name } of products) {
    if (name === suggestion) continue;
    const terms = searchWords(normalizeSearch(name));
    const unmatched = words.filter((word) => !terms.includes(word));
    if (unmatched.length !== 1 || unmatched[0].length < 4) continue;
    if (!terms.some((term) => term.length >= 4 && isOneEdit(unmatched[0], term))) continue;
    if (suggestion !== null) return null;
    suggestion = name;
  }
  return suggestion;
}

export function selectProducts(
  products,
  { query = '', category = '', available = false, sort = 'default' } = {},
) {
  const normalizedQuery = normalizeSearch(query).trim();
  const words = searchWords(normalizedQuery);
  const selected = products.filter((product) => {
    if (category && product.category !== category) return false;
    if (available && !(product.stock > 0)) return false;
    if (!words.length) return true;
    if (normalizeSearch(product.sku) === normalizedQuery) return true;

    const searchable = searchWords(normalizeSearch(`${product.name} ${product.category}`));
    const size = product.unit?.match(packageSize);
    return words.every((word) => {
      if (packageSize.test(word)) return Boolean(size && word === `${size[1]}${size[2]}`);
      return searchable.some((term) => term.includes(word));
    });
  });

  switch (sort) {
    case 'price-asc':
      return selected.sort((a, b) => a.price - b.price);
    case 'price-desc':
      return selected.sort((a, b) => b.price - a.price);
    case 'name':
      return selected.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    case 'per-kg':
      return selected.sort((a, b) => (pricePerKg(a) ?? Infinity) - (pricePerKg(b) ?? Infinity));
    default:
      return selected;
  }
}
