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
