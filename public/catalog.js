function normalizeSearch(text) {
  return text.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
}

const packageSize = /\b(\d+)\s*(kg|g)\b/;
const queryWeight =
  /(?<![\p{L}\p{N}])(?:(?:x|por)\s*)?(-?\d+(?:[.,]\d+|\s*\/\s*\d+)?)[\s\p{Pd}]*(k(?:gs?|ilos?)?|g(?:rs?|ramos?)?)\b/gu;

const variants = new Map([
  ['nuez', ['nueces']],
  ['almendra', ['almendras']],
  ['pistacho', ['pistachos']],
  ['granola', ['granolas']],
  ['barra', ['barras']],
  ['castana', ['castanas']],
  ['caju', ['cashew', 'cashews']],
]);
const canonical = new Map();
for (const [term, aliases] of variants) {
  for (const alias of aliases) canonical.set(alias, term);
}

function searchWords(text) {
  const words = text.replace(/\b(\d+)\s*(kg|g)\b/g, '$1$2').match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.map((word) => canonical.get(word) ?? word);
}

export function pricePerKg(product) {
  const size = product.unit?.match(packageSize);
  if (!size || Number(size[1]) === 0) return null;

  const kilograms = Number(size[1]) / (size[2] === 'g' ? 1000 : 1);
  return product.price / kilograms;
}

function parseWeightQuery(query) {
  const weights = new Set();
  const text = normalizeSearch(query)
    .trim()
    .replace(/½/g, '1/2')
    .replace(/\bmedio\s+(?:kilo|kg)\b/g, '500 g')
    .replace(/\b(?:x|por|un)\s*(?:kilo|kg)\b/g, '1 kg')
    .replace(queryWeight, (_, amount, unit) => {
      const [numerator, denominator = '1'] = amount.replace(',', '.').split('/');
      const grams = (Number(numerator) / Number(denominator)) * (unit.startsWith('k') ? 1000 : 1);
      weights.add(grams);
      return ' ';
    });
  const [grams] = weights;
  if (weights.size > 1 || (weights.size && (!Number.isFinite(grams) || grams <= 0))) return null;
  return { text, grams };
}

function matchesWeight(product, grams) {
  if (grams === undefined) return true;
  const size = product.unit?.match(packageSize);
  return Boolean(size && Number(size[1]) * (size[2] === 'kg' ? 1000 : 1) === grams);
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

export function searchRecovery(products, query) {
  const none = { correction: null, choices: [] };
  const parsed = parseWeightQuery(query);
  if (!parsed) return none;
  const { text, grams } = parsed;

  const words = searchWords(text);
  if (!words.some((word) => word.length >= 4) || words.some((word) => /\p{N}/u.test(word))) {
    return none;
  }
  if (selectProducts(products, { query }).length) return none;

  const choices = [];
  for (const product of products) {
    const { name } = product;
    if (!matchesWeight(product, grams)) continue;
    const terms = searchWords(normalizeSearch(name));
    const unmatched = words.filter((word) => !terms.includes(word));
    if (unmatched.length !== 1 || unmatched[0].length < 4) continue;
    // A typo can prevent a known plural or synonym from matching its canonical form.
    const candidates = terms.flatMap((term) => [term, ...(variants.get(term) ?? [])]);
    if (!candidates.some((term) => term.length >= 4 && isOneEdit(unmatched[0], term))) continue;
    choices.push(product);
  }
  if (!choices.length) return none;
  // Two packs of Golden can share a name. Never pick one of two different names.
  const { name } = choices[0];
  if (choices.some((p) => p.name !== name)) return { correction: null, choices };
  const weight =
    grams === undefined ? '' : grams % 1000 === 0 ? ' ' + grams / 1000 + ' kg' : ' ' + grams + ' g';
  return { correction: name + weight, choices: [] };
}

export function selectProducts(
  products,
  { query = '', category = '', available = false, sort = 'default' } = {},
) {
  const parsed = parseWeightQuery(query);
  if (!parsed) return [];
  const { text, grams } = parsed;

  const words = searchWords(text);
  const selected = products.filter((product) => {
    if (category && product.category !== category) return false;
    if (available && !(product.stock > 0)) return false;
    if (!matchesWeight(product, grams)) return false;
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
