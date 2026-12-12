function normalizeSearch(text) {
  return text.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
}

const packageSize = /\b(\d+)\s*(kg|g)\b/;
const queryWeight =
  /(?<![\p{L}\p{N}])(?:(?:x|por)\s*)?(-?\d+(?:[.,]\d+|\s*\/\s*\d+)?)[\s\p{Pd}]*(k(?:gs?|ilos?)?|g(?:rs?|ramos?)?)\b/gu;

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

function parseWeightQuery(query) {
  const weights = new Set();
  const text = query
    .replace(/½/g, '1/2')
    .replace(/\bmedio\s+(?:kilo|kg)\b/g, '500 g')
    .replace(/\b(?:x|por|un)\s*(?:kilo|kg)\b/g, '1 kg')
    .replace(queryWeight, (_, amount, unit) => {
      const [numerator, denominator = '1'] = amount.replace(',', '.').split('/');
      const grams = (Number(numerator) / Number(denominator)) * (unit.startsWith('k') ? 1000 : 1);
      weights.add(grams);
      return ' ';
    });
  return { text, weights };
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
  const { text, weights } = parseWeightQuery(normalizedQuery);
  const [grams] = weights;
  if (weights.size > 1 || (weights.size && (!Number.isFinite(grams) || grams <= 0))) return [];

  const words = searchWords(text);
  const selected = products.filter((product) => {
    if (category && product.category !== category) return false;
    if (available && !(product.stock > 0)) return false;
    if (grams !== undefined) {
      const size = product.unit?.match(packageSize);
      if (!size || Number(size[1]) * (size[2] === 'kg' ? 1000 : 1) !== grams) return false;
    }
    if (!words.length) return true;

    if (words.length === 1 && words[0] === normalizeSearch(product.sku)) return true;
    // Searching for barra must not also select every granola in their shared category.
    const group = searchWords(normalizeSearch(product.category));
    const searchable = searchWords(normalizeSearch(product.name));
    if (!group.includes('y') || group.every((term) => words.includes(term))) searchable.push(...group);
    return words.every((word) => searchable.some((term) => term.includes(word)));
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
